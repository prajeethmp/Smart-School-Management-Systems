/**
 * Standalone local MongoDB service manager & MongoDB Compass Desktop integration.
 * Keeps WiredTiger MongoDB running independently on 127.0.0.1:27017 so MongoDB Compass
 * Desktop App stays connected even when the Express/Vite dev server stops or restarts.
 */
const fs = require('fs');
const path = require('path');
const net = require('net');
const os = require('os');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');
const { createRequire } = require('module');

const ROOT_DIR = path.resolve(__dirname, '..');
const SERVER_DIR = path.join(ROOT_DIR, 'server');
const DATA_DIR = path.join(SERVER_DIR, 'data');
const MONGO_DATA_DIR = path.join(DATA_DIR, 'mongodb');
const PID_FILE = path.join(DATA_DIR, 'mongod.pid');
const LOG_FILE = path.join(DATA_DIR, 'mongod.log');
const SERVER_ENV_PATH = path.join(SERVER_DIR, '.env');
const DEFAULT_LOCAL_URI = 'mongodb://127.0.0.1:27017/school_management';
const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 27017;
const COMPASS_CONNECTION_NAME = 'Smart School Management';
const COMPASS_FAVORITE_COLOR = 'color1';

function requireFromWorkspace(moduleName) {
  const candidates = [
    path.join(SERVER_DIR, 'package.json'),
    path.join(ROOT_DIR, 'package.json'),
  ];
  for (const pkgPath of candidates) {
    if (!fs.existsSync(pkgPath)) continue;
    try {
      const req = createRequire(pkgPath);
      return req(moduleName);
    } catch {
      // Try next workspace manifest
    }
  }
  return require(moduleName);
}

function readConfiguredMongoUri() {
  if (process.env.MONGO_URI) return process.env.MONGO_URI.trim();
  if (!fs.existsSync(SERVER_ENV_PATH)) return DEFAULT_LOCAL_URI;
  const lines = fs.readFileSync(SERVER_ENV_PATH, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = /^MONGO_URI\s*=\s*(.+)$/.exec(trimmed);
    if (match) {
      return match[1].trim().replace(/^['"]|['"]$/g, '') || DEFAULT_LOCAL_URI;
    }
  }
  return DEFAULT_LOCAL_URI;
}

function parseLocalEndpoint(uri) {
  try {
    const parsed = new URL(uri);
    const hostname = (parsed.hostname || DEFAULT_HOST).toLowerCase();
    const port = Number(parsed.port || DEFAULT_PORT);
    const dbName = (parsed.pathname || '/school_management').replace(/^\//, '') || 'school_management';
    const isLocal = hostname === '127.0.0.1' || hostname === 'localhost';
    return { isLocal, host: hostname === 'localhost' ? '127.0.0.1' : hostname, port, dbName, uri };
  } catch {
    return { isLocal: true, host: DEFAULT_HOST, port: DEFAULT_PORT, dbName: 'school_management', uri: DEFAULT_LOCAL_URI };
  }
}

function isPortOpen(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

async function resolveMongodBinary() {
  const cmd = process.platform === 'win32' ? 'where.exe' : 'which';
  try {
    const out = execFileSync(cmd, ['mongod'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const first = out.split(/\r?\n/).find(Boolean);
    if (first && fs.existsSync(first)) return first;
  } catch {
    // System mongod not on PATH; fall back to cached mongodb-memory-server binary
  }
  const { MongoBinary } = requireFromWorkspace('mongodb-memory-server');
  return MongoBinary.getPath();
}

function getCompassConnectionsDir() {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'MongoDB Compass', 'Connections');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'MongoDB Compass', 'Connections');
  }
  return path.join(os.homedir(), '.config', 'MongoDB Compass', 'Connections');
}

function findCompassExecutable() {
  if (process.platform === 'win32') {
    const localBase = path.join(
      process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
      'MongoDBCompass'
    );
    const candidates = [];
    if (fs.existsSync(localBase)) {
      const appDirs = fs
        .readdirSync(localBase, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name.startsWith('app-'))
        .map((d) => d.name)
        .sort()
        .reverse();
      for (const dir of appDirs) {
        candidates.push(path.join(localBase, dir, 'MongoDBCompass.exe'));
      }
      candidates.push(path.join(localBase, 'MongoDBCompass.exe'));
    }
    candidates.push(path.join(process.env.ProgramFiles || 'C:\\Program Files', 'MongoDB Compass', 'MongoDBCompass.exe'));
    return candidates.find((p) => fs.existsSync(p)) || null;
  }
  if (process.platform === 'darwin') {
    const macApp = '/Applications/MongoDB Compass.app/Contents/MacOS/MongoDB Compass';
    return fs.existsSync(macApp) ? macApp : null;
  }
  try {
    const out = execFileSync('which', ['mongodb-compass'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return out || null;
  } catch {
    return null;
  }
}

/**
 * Writes or updates a saved Favorite connection JSON directly inside MongoDB Compass's
 * Connections directory using Compass 1.53+ ConnectionStorage schema.
 */
function ensureCompassFavoriteConnection(mongoUri) {
  const dir = getCompassConnectionsDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const normalizedTarget = mongoUri.replace('mongodb://localhost:', 'mongodb://127.0.0.1:');
  let existingFile = null;
  let existingDoc = null;

  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.json')) continue;
    const fullPath = path.join(dir, name);
    try {
      const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
      const connStr = parsed?.connectionInfo?.connectionOptions?.connectionString || '';
      const favName = parsed?.connectionInfo?.favorite?.name || '';
      const normalizedConn = connStr.replace('mongodb://localhost:', 'mongodb://127.0.0.1:');
      if (normalizedConn === normalizedTarget || favName === COMPASS_CONNECTION_NAME) {
        existingFile = fullPath;
        existingDoc = parsed;
        break;
      }
    } catch {
      // Skip malformed entry
    }
  }

  const id = existingDoc?.connectionInfo?.id || existingDoc?._id || crypto.randomUUID();
  const filePath = existingFile || path.join(dir, `${id}.json`);
  const payload = {
    _id: id,
    connectionInfo: {
      id,
      favorite: {
        name: COMPASS_CONNECTION_NAME,
        color: COMPASS_FAVORITE_COLOR,
      },
      savedConnectionType: 'favorite',
      lastUsed: new Date().toISOString(),
      connectionOptions: {
        connectionString: mongoUri,
      },
    },
    version: 1,
  };

  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
  return { id, filePath, uri: mongoUri, created: !existingFile };
}

async function waitForPort(host, port, timeoutMs = 15000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await isPortOpen(host, port, 500)) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function startMongod() {
  const uri = readConfiguredMongoUri();
  const endpoint = parseLocalEndpoint(uri);
  if (!endpoint.isLocal) {
    console.log(`[db-service] Configured MONGO_URI points to remote host (${endpoint.host}); skipping local mongod start.`);
    return { started: false, remote: true, uri };
  }

  if (await isPortOpen(endpoint.host, endpoint.port, 800)) {
    console.log(`[db-service] Local MongoDB already running on ${endpoint.host}:${endpoint.port}`);
    return { started: false, alreadyRunning: true, uri };
  }

  fs.mkdirSync(MONGO_DATA_DIR, { recursive: true });
  const mongodBin = await resolveMongodBinary();
  const args = [
    '--port', String(endpoint.port),
    '--bind_ip', endpoint.host,
    '--dbpath', MONGO_DATA_DIR,
    '--logpath', LOG_FILE,
    '--logappend',
  ];

  const child = spawn(mongodBin, args, {
    detached: true,
    windowsHide: true,
    stdio: 'ignore',
  });
  child.unref();

  const ready = await waitForPort(endpoint.host, endpoint.port, 15000);
  if (!ready) {
    throw new Error(`MongoDB did not accept connections on ${endpoint.host}:${endpoint.port}. Check ${LOG_FILE}`);
  }

  fs.writeFileSync(PID_FILE, String(child.pid), 'utf8');
  console.log(`[db-service] Persistent local MongoDB started (PID ${child.pid}) at ${uri}`);
  console.log(`[db-service] Data directory: ${MONGO_DATA_DIR}`);
  return { started: true, pid: child.pid, uri };
}

async function stopMongod() {
  const uri = readConfiguredMongoUri();
  const endpoint = parseLocalEndpoint(uri);
  const open = await isPortOpen(endpoint.host, endpoint.port, 800);

  if (open) {
    try {
      const mongoose = requireFromWorkspace('mongoose');
      await mongoose.connect(`mongodb://${endpoint.host}:${endpoint.port}/admin`, {
        serverSelectionTimeoutMS: 2000,
      });
      try {
        await mongoose.connection.db.admin().command({ shutdown: 1 });
      } catch {
        // Expected: connection closes cleanly while mongod shuts down
      }
      await mongoose.disconnect().catch(() => {});
      console.log(`[db-service] Cleanly shut down MongoDB on ${endpoint.host}:${endpoint.port}`);
    } catch (err) {
      if (fs.existsSync(PID_FILE)) {
        const pid = Number(fs.readFileSync(PID_FILE, 'utf8').trim());
        if (pid) {
          try {
            process.kill(pid, 'SIGTERM');
            console.log(`[db-service] Sent SIGTERM to mongod PID ${pid}`);
          } catch {
            console.warn(`[db-service] Could not signal PID ${pid}: ${err.message}`);
          }
        }
      }
    }
  } else {
    console.log(`[db-service] No MongoDB listener active on ${endpoint.host}:${endpoint.port}`);
  }

  if (fs.existsSync(PID_FILE)) {
    fs.unlinkSync(PID_FILE);
  }
}

async function statusMongod() {
  const uri = readConfiguredMongoUri();
  const endpoint = parseLocalEndpoint(uri);
  const running = await isPortOpen(endpoint.host, endpoint.port, 800);
  const compassExe = findCompassExecutable();
  const compassConn = ensureCompassFavoriteConnection(uri);
  let collections = [];

  if (running) {
    const mongoose = requireFromWorkspace('mongoose');
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    const cols = await mongoose.connection.db.listCollections().toArray();
    for (const c of cols.sort((a, b) => a.name.localeCompare(b.name))) {
      const count = await mongoose.connection.db.collection(c.name).countDocuments();
      collections.push({ name: c.name, count });
    }
    await mongoose.disconnect();
  }

  console.log(JSON.stringify({
    uri,
    running,
    dbName: endpoint.dbName,
    dataDir: MONGO_DATA_DIR,
    pid: fs.existsSync(PID_FILE) ? Number(fs.readFileSync(PID_FILE, 'utf8').trim()) : null,
    compassExecutable: compassExe,
    compassSavedConnection: compassConn.filePath,
    compassConnectionId: compassConn.id,
    collectionCount: collections.length,
    collections,
  }, null, 2));
}

async function openCompass() {
  await startMongod();
  const uri = readConfiguredMongoUri();
  const saved = ensureCompassFavoriteConnection(uri);
  const compassExe = findCompassExecutable();
  console.log(`[db-service] Registered MongoDB Compass Favorite "${COMPASS_CONNECTION_NAME}" (${saved.id})`);
  console.log(`[db-service] Saved file: ${saved.filePath}`);

  if (!compassExe) {
    console.log(`[db-service] Open MongoDB Compass manually and select "${COMPASS_CONNECTION_NAME}" (${uri}).`);
    return saved;
  }

  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  delete cleanEnv.CHROME_CRASHPAD_PIPE_NAME;
  delete cleanEnv.NODE_USE_SYSTEM_CA;

  const child = spawn(compassExe, [saved.id], {
    detached: true,
    windowsHide: false,
    stdio: 'ignore',
    env: cleanEnv,
  });
  child.unref();
  console.log(`[db-service] Launched MongoDB Compass connected to "${COMPASS_CONNECTION_NAME}" (${uri})`);
  return saved;
}

async function main() {
  const action = (process.argv[2] || 'start').toLowerCase();
  if (action === 'start') {
    await startMongod();
  } else if (action === 'stop') {
    await stopMongod();
  } else if (action === 'status') {
    await statusMongod();
  } else if (action === 'register-compass') {
    const saved = ensureCompassFavoriteConnection(readConfiguredMongoUri());
    console.log(`[db-service] Compass Favorite saved: ${saved.filePath} (id=${saved.id})`);
  } else if (action === 'compass') {
    await openCompass();
  } else {
    console.error(`Unknown action "${action}". Use: start | stop | status | register-compass | compass`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[db-service] Error:', err.message || err);
  process.exit(1);
});
