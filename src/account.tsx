import { useState, type FormEvent } from 'react';
import { useApp } from './lib';
import { Button, FormModal, ModalFrame, Mono } from './ui';

export function SignInModal() {
  const { me, act, closeModal } = useApp();
  const [room, setRoom] = useState(me?.room ?? '');
  const [code, setCode] = useState('');

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (await act('POST', '/api/verify', { room, code }, `Verified for room ${room}`)) closeModal();
  }
  async function signOut() {
    if (await act('POST', '/auth/logout', undefined, 'Signed out')) closeModal();
  }

  if (!me) {
    return (
      <ModalFrame title="Sign in">
        <p className="text-muted leading-relaxed mb-4">Use your <Mono>@pilani.bits-pilani.ac.in</Mono> Google account. After that you'll enter your room and the join code posted at <Mono>1111 Chowki</Mono>, once.</p>
        <a href="/auth/login" className="inline-block px-4 py-2 rounded-lg bg-ink text-paper font-medium hover:bg-ink/90">Continue with Google</a>
      </ModalFrame>
    );
  }
  return (
    <ModalFrame title={me.resident ? 'Your account' : 'Verify your room'}>
      <div className="flex items-center justify-between gap-3 mb-4 p-3 rounded-lg bg-stoneSoft">
        <span>{me.name}<br /><Mono>{me.email}</Mono></span>
        <Button look="link" onClick={() => void signOut()}>Sign out</Button>
      </div>
      <form onSubmit={verify} className="grid grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="v-room" className="block font-medium mb-1">Room *</label>
          <input id="v-room" className="field font-mono" required inputMode="numeric" value={room} onChange={(e) => setRoom(e.target.value)} placeholder="e.g. 2134" />
        </div>
        <div>
          <label htmlFor="v-code" className="block font-medium mb-1">Join code *</label>
          <input id="v-code" className="field font-mono" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="Posted at 1111 Chowki" />
        </div>
        <div className="col-span-2 flex justify-end"><Button look="primary" type="submit">{me.room ? 'Change room' : 'Verify'}</Button></div>
      </form>
    </ModalFrame>
  );
}

export function AccessModal() {
  const { ledger, act } = useApp();
  const access = ledger.access;
  if (!access) return null;
  return (
    <FormModal title="Access & export" submit="Save access"
      intro={<>Always HReps, set in the Worker config: <Mono>{access.permanentHreps.join(', ') || 'none'}</Mono></>}
      fields={[
        { name: 'joinCode', label: 'Join code (post this at 1111 Chowki)', value: access.joinCode, required: true, max: 40 },
        { name: 'residentsOnly', label: 'Hide the whole portal from people who aren’t verified residents', type: 'checkbox', value: access.residentsOnly },
        { name: 'hrepEmails', label: 'Extra HRep emails (comma-separated)', type: 'textarea', value: access.hrepEmails.join(', ') },
        { name: 'hsrEmails', label: 'HSR emails (comma-separated)', type: 'textarea', value: access.hsrEmails.join(', ') },
      ]}
      onSubmit={(values) => act('PUT', '/api/access', values, 'Access settings saved')}
      extra={<a href="/api/export" className="text-terracotta hover:underline">Export JSON</a>} />
  );
}
