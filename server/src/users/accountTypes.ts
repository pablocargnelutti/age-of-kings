export type AccountProblem = 'invalidEmail' | 'invalidPassword' | 'emailTaken';

export interface Credentials {
  email: string;
  password: string;
}
