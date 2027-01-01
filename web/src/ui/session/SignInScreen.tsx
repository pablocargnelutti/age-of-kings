import { useState, type FormEvent } from 'react';
import { getSignInProblem, signIn, signUp, type Player, type SignInProblem } from '../../api/sessionApi.ts';

const PROBLEM_TEXTS: Record<SignInProblem, string> = {
  wrongCredentials: 'The email or the password is wrong.',
  tooManyAttempts: 'Too many attempts. Wait a minute and try again.',
  invalidEmail: 'That email does not look right.',
  invalidPassword: 'The password must have between 8 and 200 characters.',
  invalidName: 'The name must have between 3 and 20 letters or numbers. Spaces, dots and hyphens can go between them.',
  emailTaken: 'That email already has an account.',
  nameTaken: 'Another player already has that name.',
};

/** Lets a person sign in, or create an account. */
export function SignInScreen({ onSignIn }: { onSignIn: (player: Player | null) => void }) {
  const [isNew, setIsNew] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string>();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (field: string) => String(form.get(field) ?? '');
    const credentials = { email: read('email'), password: read('password') };

    setSending(true);
    setProblem(undefined);
    try {
      onSignIn(await (isNew ? signUp({ ...credentials, playerName: read('playerName') }) : signIn(credentials)));
    } catch (error) {
      const reason = getSignInProblem(error);
      if (!reason) console.error(error);
      setProblem(reason ? PROBLEM_TEXTS[reason] : 'The server is not answering. Try again.');
      setSending(false);
    }
  };

  const switchForm = () => {
    setIsNew(!isNew);
    setProblem(undefined);
  };

  return (
    <main className="sign-in">
      <form className="panel" onSubmit={handleSubmit}>
        <h1>Age of Kings</h1>
        {isNew && (
          <label>
            Player name
            <input name="playerName" autoComplete="nickname" minLength={3} maxLength={20} required />
            <small>Other players will see it.</small>
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={isNew ? 'new-password' : 'current-password'}
            minLength={isNew ? 8 : undefined}
            maxLength={200}
            required
          />
          {isNew && <small>At least 8 characters.</small>}
        </label>
        {problem && <p role="alert" className="problem">{problem}</p>}
        <button type="submit" className="button is-main" disabled={sending}>
          {isNew ? 'Create account' : 'Sign in'}
        </button>
        <button type="button" className="link" disabled={sending} onClick={switchForm}>
          {isNew ? 'I already have an account' : 'Create a new account'}
        </button>
      </form>
    </main>
  );
}
