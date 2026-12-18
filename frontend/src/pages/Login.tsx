import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../services/api';
import { login, register } from '../services/authService';
import './Login.css';

export default function Login() {
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [isError, setIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    setIsError(false);

    if (isRegistering && password !== confirmPassword) {
      setIsError(true);
      setNotice('The passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = isRegistering
        ? await register(email, password)
        : await login(email, password);
      setSignedInEmail(response.user.email);
      setNotice(isRegistering ? 'Your account is ready.' : 'You are now signed in.');
      window.dispatchEvent(new Event('mindbalance-auth-change'));
    } catch (error) {
      setIsError(true);
      setNotice(error instanceof ApiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function switchMode() {
    setIsRegistering((current) => !current);
    setNotice('');
    setIsError(false);
    setSignedInEmail('');
  }

  return (
    <main className="login-page">
      <div className="login-glow login-glow-one" aria-hidden="true" />
      <div className="login-glow login-glow-two" aria-hidden="true" />
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-art" aria-hidden="true">
          <span className="login-orbit login-orbit-one" />
          <span className="login-orbit login-orbit-two" />
          <div className="login-mark">M</div>
          <span className="login-art-spark login-art-spark-one">✦</span>
          <span className="login-art-spark login-art-spark-two">✧</span>
        </div>
        <p className="login-eyebrow">MindBalance · Digital well-being</p>
        <h1 id="login-title">{signedInEmail ? 'Welcome in' : isRegistering ? 'Create your account' : 'A calmer space starts here'}</h1>
        <p className="login-intro">
          {signedInEmail
            ? `Signed in as ${signedInEmail}. Your account is ready to use.`
            : isRegistering
              ? 'Create an account to continue your well-being journey.'
              : 'Sign in to continue to your MindBalance account.'}
        </p>

        {!signedInEmail ? (
          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="login-email">Email address</label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              maxLength={254}
              required
              onChange={(event) => { setEmail(event.target.value); setNotice(''); }}
            />

            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete={isRegistering ? 'new-password' : 'current-password'}
              placeholder={isRegistering ? 'At least 8 characters' : 'Enter your password'}
              value={password}
              minLength={isRegistering ? 8 : undefined}
              maxLength={128}
              required
              onChange={(event) => { setPassword(event.target.value); setNotice(''); }}
            />

            {isRegistering && <>
              <label htmlFor="login-confirm-password">Confirm password</label>
              <input
                id="login-confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Enter your password again"
                value={confirmPassword}
                minLength={8}
                maxLength={128}
                required
                onChange={(event) => { setConfirmPassword(event.target.value); setNotice(''); }}
              />
            </>}

            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Please wait…' : isRegistering ? 'Create account' : 'Log in'}
              {!isSubmitting && <span aria-hidden="true">→</span>}
            </button>
            {notice && <p className={`login-notice${isError ? ' is-error' : ''}`} role={isError ? 'alert' : 'status'}>{notice}</p>}
          </form>
        ) : (
          <Link className="login-submit-link" to="/">Continue to MindBalance <span aria-hidden="true">→</span></Link>
        )}

        {!signedInEmail && <p className="login-switch">
          {isRegistering ? 'Already have an account?' : 'New to MindBalance?'}{' '}
          <button type="button" onClick={switchMode}>{isRegistering ? 'Log in' : 'Create an account'}</button>
        </p>}
        <Link className="login-home-link" to="/">Back to home</Link>
        <p className="login-footnote">A little more balance, one step at a time.</p>
      </section>
    </main>
  );
}
