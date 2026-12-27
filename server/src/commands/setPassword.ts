// Changes a forgotten password. Usage: npm run set-password -- ana@example.com
import { createInterface } from 'node:readline/promises';
import { loadConfig } from '../config/config.ts';
import { openDatabase } from '../database/database.ts';
import { AccountError, changePassword } from '../users/accounts.ts';

const email = process.argv[2];
if (!email) {
  console.error('Usage: npm run set-password -- <email>');
  process.exit(1);
}

const database = await openDatabase(loadConfig().databaseUrl);
const terminal = createInterface({ input: process.stdin, output: process.stdout });
try {
  const password = await terminal.question(`New password for ${email}: `);
  if (await changePassword(database, { email, password })) {
    console.log('Password changed. The account was signed out everywhere.');
  } else {
    console.error('No account has that email.');
    process.exitCode = 1;
  }
} catch (error) {
  if (!(error instanceof AccountError)) throw error;
  console.error('The password must have between 8 and 200 characters.');
  process.exitCode = 1;
} finally {
  terminal.close();
  await database.$disconnect();
}
