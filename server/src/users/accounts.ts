import { isDuplicate, type Database } from '../database/database.ts';
import type { AccountProblem, Credentials } from './accountTypes.ts';
import { hashPassword, isValidPassword, matchesPassword } from './passwords.ts';

/** An account cannot be created or changed as asked. */
export class AccountError extends Error {
  override name = 'AccountError';
  readonly problem: AccountProblem;

  constructor(problem: AccountProblem) {
    super(`Account rejected: ${problem}`);
    this.problem = problem;
  }
}

/** An account that passed every check and is ready to be saved. */
export interface PreparedAccount {
  email: string;
  passwordHash: string;
}

/** Separate from `saveAccount` because hashing is slow, and should not keep a transaction open. */
export async function prepareAccount({ email, password }: Credentials): Promise<PreparedAccount> {
  const normalizedEmail = normalizeEmail(email);
  if (!isValidEmail(normalizedEmail)) throw new AccountError('invalidEmail');
  if (!isValidPassword(password)) throw new AccountError('invalidPassword');
  return { email: normalizedEmail, passwordHash: await hashPassword(password) };
}

/** Returns the id of the new account. */
export async function saveAccount(database: Database, account: PreparedAccount): Promise<string> {
  try {
    const { id } = await database.account.create({ data: account });
    return id;
  } catch (error) {
    throw isDuplicate(error) ? new AccountError('emailTaken') : error;
  }
}

let unusedHash: Promise<string> | undefined;

/** Returns the id of the account, or `undefined` if the email or the password is wrong. */
export async function checkCredentials(
  database: Database,
  { email, password }: Credentials,
): Promise<string | undefined> {
  if (!isValidPassword(password)) return undefined;
  const account = await database.account.findUnique({ where: { email: normalizeEmail(email) } });
  // An unknown email has to take as long as a wrong password, or the wait would tell who has an account.
  unusedHash ??= hashPassword('nobody has this password');
  const matches = await matchesPassword(password, account?.passwordHash ?? (await unusedHash));
  return account && matches ? account.id : undefined;
}

/** Also signs the account out everywhere. Returns false if there is no account with that email. */
export async function changePassword(database: Database, { email, password }: Credentials): Promise<boolean> {
  if (!isValidPassword(password)) throw new AccountError('invalidPassword');
  const account = await database.account.findUnique({ where: { email: normalizeEmail(email) } });
  if (!account) return false;

  await database.account.update({
    where: { id: account.id },
    data: { passwordHash: await hashPassword(password), sessions: { deleteMany: {} } },
  });
  return true;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Only catches typing mistakes. Whether the address exists can only be known by writing to it. */
function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
