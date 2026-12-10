import { useEffect, useState } from 'react';
import HearingAidChoice from './HearingAidChoice.jsx';
import NavBar from './NavBar.jsx';
import { ACCESS, accessDoes, accessLabel, canManage, canPlay } from './access.js';
import {
  cancelInvite, createInvite, inviteLink, listInvites, listMembers, normalizeEmail, removeMember, setHearingAid, setMemberAccess, setOwnerSetup,
} from './group.js';
import { BackIcon, CheckIcon, CopyIcon, MailIcon, MessageIcon, MoreIcon, PlusIcon } from './icons.jsx';
import { emailLink, inviteMessage, textLink } from './inviteMessage.js';

// A person's initials in a colored circle, e.g. "AS" for Ann Smith.
export function Avatar({ name, index = 0 }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0].toUpperCase()).join('');
  return <span className={`avatar avatar-${index % 4}`} aria-hidden="true">{initials}</span>;
}

// "Invite people and manage..." from "invite people and manage...".
const sentence = (text) => text[0].toUpperCase() + text.slice(1);

// The 4 access levels to pick from, each with what it can do.
function AccessChoice({ value, onChange, name }) {
  return (
    <fieldset className="checklist">
      <legend className="field-label">What can they do?</legend>
      {ACCESS.map((level) => (
        <label key={level.key} className={`check-row${value === level.key ? ' on' : ''}`}>
          <input type="radio" name={name} checked={value === level.key} onChange={() => onChange(level.key)} />
          <span className="check-box round" aria-hidden="true"><CheckIcon /></span>
          <span className="access-text">
            <strong>{level.label}</strong>
            <span>{sentence(level.does)}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

// "Oct 26"
const shortDate = (timestamp) => timestamp.toDate().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

// Copy an invite link or message. Returns false if the browser refused, so the caller can show it instead.
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// The Care team screen: who's on the team and what each person can do. The lead caregiver and
// administrators invite people, change their access and remove them. Members can leave; the lead
// caregiver can't, since every team needs one.
export default function CareTeam({ user, group, notice: startNotice, menuButton, backButton, onInvite, onLeft, onHearingAid }) {
  const isOwner = group.ownerId === user.uid;
  const manager = canManage(group.access);
  const [members, setMembers] = useState(null);
  const [invites, setInvites] = useState(null);
  const [open, setOpen] = useState(null); // the row whose options are showing: a uid or an invite id
  const [confirming, setConfirming] = useState(null); // a member uid to remove, or 'leave'
  const [changing, setChanging] = useState(null); // { uid, access } while changing someone's access
  const [resending, setResending] = useState(null); // an invite to send again
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(startNotice);

  async function load() {
    try {
      const [people, pending] = await Promise.all([listMembers(group), manager ? listInvites(group.id) : []]);
      setMembers(people);
      setInvites(pending);
    } catch (err) {
      setError(`Could not load the care team: ${err.message}`);
    }
  }

  useEffect(() => {
    load();
  }, [group.id]);

  async function run(action, message) {
    setBusy(true);
    setError('');
    try {
      await action();
      setNotice(message);
      setOpen(null);
      setConfirming(null);
      setChanging(null);
      await load();
    } catch (err) {
      setError(`That didn't work: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    setBusy(true);
    setError('');
    try {
      await removeMember(group.id, user.uid);
      await onLeft(`You left ${group.name}'s care team.`);
    } catch (err) {
      setError(`That didn't work: ${err.message}`);
      setBusy(false);
    }
  }

  async function copyInviteLink(invite) {
    const url = inviteLink(group.id, invite.id);
    const copied = await copyText(url);
    setNotice(copied ? `Copied the invite link for ${invite.email}.` : '');
    setError(copied ? '' : `Your browser didn't allow copying. The link is: ${url}`);
  }

  const toggle = (id) => {
    setOpen(open === id ? null : id);
    setConfirming(null);
    setChanging(null);
  };
  if (resending) {
    const link = { email: resending.email, url: inviteLink(group.id, resending.id) };
    return <SendInvite group={group} link={link} onDone={() => { setResending(null); setOpen(null); }} />;
  }

  const owner = members?.find((m) => m.uid === group.ownerId);
  const others = members?.filter((m) => m.uid !== group.ownerId) ?? [];

  function personRow(person, index) {
    const you = person.uid === user.uid;
    const lead = person.uid === group.ownerId;
    const canChange = manager && !you && !lead;
    return (
      <div key={person.uid}>
        <div className="person-row">
          <Avatar name={person.name} index={index} />
          <span className="person-text">
            <strong>
              {person.name}
              {you && <span className="muted"> (you)</span>}
            </strong>
            <span>{lead ? 'Lead caregiver' : accessLabel(person.access)}</span>
            <span>{person.email}</span>
          </span>
          {canChange && (
            <button
              className="more-button"
              onClick={() => toggle(person.uid)}
              aria-expanded={open === person.uid}
              aria-label={`Options for ${person.name}`}
            >
              <MoreIcon />
            </button>
          )}
        </div>
        {open === person.uid && (
          changing?.uid === person.uid ? (
            <div className="slot-confirm change-access">
              <AccessChoice value={changing.access} onChange={(access) => setChanging({ uid: person.uid, access })} name={`access-${person.uid}`} />
              <div className="confirm">
                <div className="buttons">
                  <button
                    className="pill pill-primary"
                    onClick={() => run(() => setMemberAccess(group.id, person.uid, changing.access), `${person.name} now has ${accessLabel(changing.access)} access.`)}
                    disabled={busy || changing.access === person.access}
                  >
                    Save
                  </button>
                  <button className="pill pill-white" onClick={() => setChanging(null)} disabled={busy}>Cancel</button>
                </div>
              </div>
            </div>
          ) : confirming === person.uid ? (
            <div className="confirm slot-confirm">
              <p>Remove {person.name}? They won&apos;t see or record {group.name}&apos;s stories anymore. Their stories stay.</p>
              <div className="buttons">
                <button className="pill pill-record" onClick={() => run(() => removeMember(group.id, person.uid), `Removed ${person.name} from the care team.`)} disabled={busy}>
                  Remove
                </button>
                <button className="pill pill-white" onClick={() => setConfirming(null)} disabled={busy}>Keep</button>
              </div>
            </div>
          ) : (
            <div className="story-actions double">
              <button className="action edit" onClick={() => setChanging({ uid: person.uid, access: person.access })}>Change access</button>
              <button className="action delete" onClick={() => setConfirming(person.uid)}>Remove</button>
            </div>
          )
        )}
      </div>
    );
  }

  return (
    <>
      <NavBar left={backButton} right={menuButton} />
      <main className="content team-page">
        <h1 className="page-title">{group.name}&apos;s care team</h1>
        <p className="lead">
          {isOwner
            ? "As the lead caregiver, you invite people, choose what each person can do, and remove them."
            : `With ${accessLabel(group.access)} access, you can ${accessDoes(group.access)}.`}
        </p>
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <p className="error" role="alert">{error}</p>}

        {canPlay(group.access) && (
          <section className="group-section">
            <h2 className="group-label">Listening settings</h2>
            <HearingAidChoice name={group.name} value={group.hearingAid} disabled={busy} onChange={async (answer) => {
              if (group.hearingAid === answer) return;
              setBusy(true);
              setError('');
              try {
                await setHearingAid(group.id, answer);
                onHearingAid(answer);
                setNotice('Listening settings saved.');
              } catch (err) {
                setError(`Could not save listening settings: ${err.message}`);
              } finally {
                setBusy(false);
              }
            }} />
          </section>
        )}

        {!members ? (
          !error && <p className="lead">Loading the care team...</p>
        ) : (
          <>
            <section className="group-section">
              <h2 className="group-label">Leads the care team</h2>
              <div className="story-list">{owner && personRow(owner, 0)}</div>
            </section>

            <section className="group-section">
              <h2 className="group-label">Family and friends</h2>
              <div className="story-list">
                {others.map((person, i) => personRow(person, i + 1))}
                {others.length === 0 && <p className="add-row muted">Nobody else yet.</p>}
                {manager && (
                  <button className="add-row" onClick={onInvite}>
                    <PlusIcon />
                    Invite someone
                  </button>
                )}
              </div>
            </section>

            {manager && invites.length > 0 && (
              <section className="group-section">
                <h2 className="group-label">Invited, not joined yet</h2>
                <div className="story-list">
                  {invites.map((invite) => (
                    <div key={invite.id}>
                      <div className="person-row">
                        <span className="avatar avatar-pending" aria-hidden="true">?</span>
                        <span className="person-text">
                          <strong>{invite.email}</strong>
                          <span>{accessLabel(invite.access)} · Invited {shortDate(invite.createdAt)}</span>
                        </span>
                        <button
                          className="more-button"
                          onClick={() => toggle(invite.id)}
                          aria-expanded={open === invite.id}
                          aria-label={`Options for the invite to ${invite.email}`}
                        >
                          <MoreIcon />
                        </button>
                      </div>
                      {open === invite.id && (
                        <div className="story-actions triple">
                          <button className="action edit" onClick={() => { setResending(invite); window.scrollTo(0, 0); }}>Send again</button>
                          <button className="action edit" onClick={() => copyInviteLink(invite)}>Copy link</button>
                          <button className="action delete" onClick={() => run(() => cancelInvite(group.id, invite.id), `Canceled the invite to ${invite.email}.`)} disabled={busy}>
                            Cancel invite
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {!isOwner && (
              <div className="actions">
                {confirming === 'leave' ? (
                  <div className="confirm">
                    <p>Leave {group.name}&apos;s care team? You won&apos;t see its stories unless you&apos;re invited again.</p>
                    <div className="buttons">
                      <button className="pill pill-record" onClick={leave} disabled={busy}>Leave</button>
                      <button className="pill pill-white" onClick={() => setConfirming(null)} disabled={busy}>Stay</button>
                    </div>
                  </div>
                ) : (
                  <button className="pill pill-danger" onClick={() => setConfirming('leave')}>Leave this care team</button>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}

// Inviting someone: their email address and what they can do, then sending the invite (SendInvite).
export function InviteSomeone({ user, group, backButton, menuButton, onDone, clinicianSetup = false, onSetupSaved, initialLink = null }) {
  const [email, setEmail] = useState('');
  const [access, setAccess] = useState(clinicianSetup ? 'clinician' : 'stories');
  const [link, setLink] = useState(initialLink); // { email, url } once the invite exists
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState(''); // when the address already has an invite

  async function submit(event) {
    event.preventDefault();
    const address = normalizeEmail(email);
    setBusy(true);
    setError('');
    try {
      const [members, invites] = await Promise.all([listMembers(group), listInvites(group.id)]);
      if (members.some((m) => m.email === address)) {
        setError(`${address} is already on the care team.`);
        return;
      }
      const existing = invites.find((invite) => invite.email === address);
      if (clinicianSetup && existing && existing.access !== 'clinician') {
        setError(`${address} already has a pending invite with different access. Cancel it before creating a clinician invite.`);
        return;
      }
      const inviteId = existing?.id ?? await createInvite(group, user, address, access, clinicianSetup);
      if (clinicianSetup && existing) await setOwnerSetup(group.id, 'caregiver', 'yes');
      if (clinicianSetup) {
        await onSetupSaved();
        try { localStorage.removeItem(`fastapp.setup.${group.id}`); } catch { /* Storage is optional. */ }
      }
      setWarning(existing ? `${address} was already invited, with ${accessLabel(existing.access)} access. This sends the same invite.` : '');
      setLink({ email: address, url: inviteLink(group.id, inviteId) });
    } catch (err) {
      setError(`Could not create the invite: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  if (link) return <SendInvite group={group} link={link} warning={warning} onDone={onDone} />;

  return (
    <>
      <NavBar left={backButton} right={menuButton} />
      <main className="content team-page">
        <h1 className="page-title">{clinicianSetup ? 'Invite a clinician' : 'Invite someone'}</h1>
        <form className="sign-in-form" onSubmit={submit}>
          <label className="field">
            <span className="field-label">Their email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck="false"
              required
            />
          </label>
          {!clinicianSetup && <AccessChoice value={access} onChange={setAccess} name="invite-access" />}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="pill pill-primary" type="submit" disabled={busy}>Create invite</button>
        </form>
      </main>
    </>
  );
}

// The whole invite message in a card: tapping anywhere on it copies the message, to paste into an
// email or a text. If the browser refuses, the message stays on screen to select and copy by hand,
// and selecting part of it doesn't copy the whole message again.
function CopyMessage({ text }) {
  const [state, setState] = useState(''); // '', 'copied' or 'failed'
  const copy = async () => setState((await copyText(text)) ? 'copied' : 'failed');
  const tapCard = () => {
    if (!window.getSelection()?.toString()) copy();
  };
  const label = { '': 'Tap to copy this message', copied: 'Copied', failed: "Couldn't copy. Select the message and copy it." }[state];
  return (
    <div className={`copy-card ${state}`} onClick={tapCard}>
      <button type="button" className="copy-head" onClick={(event) => { event.stopPropagation(); copy(); }}>
        {state === 'copied' ? <CheckIcon /> : <CopyIcon />}
        {label}
      </button>
      <p className="copy-text">{text}</p>
    </div>
  );
}

// Sending an invite that exists, from the sender's own phone: by email (their email app opens with it
// filled in), by text (copy the message, then Messages opens), or just the link.
// `warning` says when the address was already invited, with which access; it stays on the choice screen.
export function SendInvite({ group, link, warning = '', onDone }) {
  const [via, setVia] = useState(null); // null, 'email' or 'text'
  const [showMessage, setShowMessage] = useState(false); // the email's message, to copy if no email app opens
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const message = inviteMessage({ patientName: group.name, email: link.email, url: link.url });

  function choose(next) {
    setVia(next);
    setShowMessage(false);
    setNotice('');
    setError('');
    window.scrollTo(0, 0);
  }

  async function copyLink() {
    const copied = await copyText(link.url);
    setNotice(copied ? 'Copied the link.' : '');
    setError(copied ? '' : `Your browser didn't allow copying. The link is: ${link.url}`);
  }

  const done = <button className="nav-button strong" onClick={onDone}>Done</button>;
  const back = (
    <button className="nav-button" onClick={() => choose(null)}>
      <BackIcon />
      Back
    </button>
  );

  if (via === 'email') {
    return (
      <>
        <NavBar left={back} right={done} />
        <main className="content team-page">
          <h1 className="page-title">Email the invite</h1>
          <dl className="card send-fields">
            <dt>To</dt>
            <dd>{link.email}</dd>
            <dt>Subject</dt>
            <dd>{message.subject}</dd>
          </dl>
          {showMessage && <CopyMessage text={message.body} />}
          <div className="actions">
            <a className="pill pill-primary" href={emailLink({ email: link.email, ...message })}>
              <MailIcon />
              Open email
            </a>
            {!showMessage && <button className="pill pill-quiet" onClick={() => setShowMessage(true)}>Copy message instead</button>}
          </div>
        </main>
      </>
    );
  }

  if (via === 'text') {
    return (
      <>
        <NavBar left={back} right={done} />
        <main className="content team-page">
          <h1 className="page-title">Text the invite</h1>
          <CopyMessage text={message.body} />
          <div className="actions">
            <a className="pill pill-primary" href={textLink(message.body)}>
              <MessageIcon />
              Open Messages
            </a>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <NavBar right={done} />
      <main className="content team-page">
        <h1 className="page-title">Send the invite</h1>
        <p className="lead">To <strong>{link.email}</strong></p>
        {warning && <p className="notice caution" role="status">{warning}</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="choice-card send-choice" onClick={() => choose('email')}>
          <span className="choice-icon"><MailIcon /></span>
          <span className="choice-text"><strong>Email</strong></span>
        </button>
        <button className="choice-card send-choice" onClick={() => choose('text')}>
          <span className="choice-icon"><MessageIcon /></span>
          <span className="choice-text"><strong>Text</strong></span>
        </button>
        <div className="actions">
          <button className="pill pill-quiet" onClick={copyLink}>
            <CopyIcon />
            Copy link
          </button>
        </div>
      </main>
    </>
  );
}
