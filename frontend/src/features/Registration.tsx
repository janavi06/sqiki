import { useEffect, useState } from 'react';

import Dialog from '@/components/Dialog';
import { api, message } from '@/lib/api';

type Props = { close: () => void; done: () => Promise<void>; doctor?: string };

export default function Registration({ close, done, doctor }: Props) {
  const [signup, setSignup] = useState(true);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [challenge, setChallenge] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(0);
  const [lastNumber, setLastNumber] = useState('');
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function submit(resend = false) {
    if (busy || ((!challenge || resend) && cooldown)) return;
    setBusy(true);
    setError('');
    try {
      if (!challenge || resend) {
        const response = await api(resend ? '/auth/resend-otp' : '/auth/send-otp','POST',
          {phoneNumber: '+91' + phone, consent: true, purpose: signup ? 'signup' : 'login'});
        setChallenge(response.challengeId);
        setLastNumber(phone);
        setWait(response.resendAfter);
        setCode('');
      } else {
        await api('/auth/verify-otp','POST',{challengeId:challenge,otp:code});
        await done();
      }
    } catch (err) {
      const text = message(err);
      const retry = /^Try again in ([0-9]+) seconds/.exec(text);
      if (retry && (!challenge || resend)) {
        setLastNumber(phone);
        setWait(Number(retry[1]));
        setError('Too many requests. Please wait before requesting another OTP.');
      } else {
        if (text.startsWith('User already exists') || text.startsWith('No account found')) {
          setSignup(text.startsWith('No account found'));
          setChallenge('');
          setCode('');
        }
        setError(text);
      }
    } finally {
      setBusy(false);
    }
  }

  const title = challenge ? 'Enter OTP' : signup ? 'Sign up' : 'Login';
  const cooldown = lastNumber === phone && wait > 0;
  return (
    <Dialog title={title} close={() => { if (!busy) close(); }}>
      <form className="phoneCard" onSubmit={e => { e.preventDefault(); void submit(); }}>
        <div className="switchLine">
          {challenge ? "We've sent an OTP to your phone number." : <>
            or <button type="button" disabled={busy} onClick={() => {setSignup(!signup); setError('');}}>
              {signup ? 'login to your account' : 'create an account'}
            </button>
          </>}
        </div>
        {doctor && <span className="savingFor">Saving {doctor} to your shortlist after verification.</span>}
        <div className="phoneFields">
          <label>
            <span>Phone number</span>
            <span className="phoneLine">
              <span>IN +91</span>
              <input type="tel" aria-label="Phone number" autoComplete="tel-national"
                inputMode="numeric" placeholder="Phone number" required pattern="[6-9][0-9]{9}"
                value={phone} readOnly={!!challenge || busy}
                onChange={e => {setError(''); setPhone(e.target.value.replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'').slice(0,10));}}/>
            </span>
          </label>
          {challenge && <>
            <button type="button" className="editPhone" disabled={busy} onClick={() => {
              setChallenge(''); setCode(''); setError('');
            }}>Edit</button>
            <label key={challenge}>
              <span>One time password</span>
              <input autoFocus required aria-label="One time password" autoComplete="one-time-code"
                inputMode="numeric" pattern="[0-9]{6}" value={code} readOnly={busy}
                onChange={e => setCode(e.target.value.replace(/\D/g,'').slice(0,6))}/>
            </label>
          </>}
        </div>
        {error && <div role="alert">{error}</div>}
        <button className="primary" disabled={busy || (!challenge && cooldown)}>
          {busy ? 'Please wait…' : challenge ? 'VERIFY OTP' : cooldown ? 'Try again in ' + wait + 's' : signup ? 'CONTINUE' : 'LOGIN'}
        </button>
        {challenge ? <button className="resend" type="button" disabled={busy || cooldown} onClick={() => void submit(true)}>
          {cooldown ? 'Resend OTP in ' + wait + 's' : 'Resend OTP'}
        </button> : <p>{signup ? 'By creating an account, I accept the ' : 'By clicking on Login, I accept the '}
          <strong>Terms &amp; Conditions &amp; Privacy Policy</strong>
        </p>}
      </form>
    </Dialog>
  );
}
