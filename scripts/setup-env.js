const fs = require('fs');
const path = require('path');

const pairs = [
  {
    example: path.join(__dirname, '..', 'server', '.env.example'),
    target: path.join(__dirname, '..', 'server', '.env'),
  },
  {
    example: path.join(__dirname, '..', 'client', '.env.example'),
    target: path.join(__dirname, '..', 'client', '.env'),
  },
];

for (const { example, target } of pairs) {
  if (fs.existsSync(example) && !fs.existsSync(target)) {
    fs.copyFileSync(example, target);
    console.log(`[setup-env] Created ${path.relative(process.cwd(), target)} from .env.example`);
  }
}
