import { useEffect, useMemo, useRef, useState } from 'react';
import ClipPlayer from './ClipPlayer.jsx';
import { CHIME_DURATION, chimeWav } from './chime.js';
import HearingAidChoice from './HearingAidChoice.jsx';
import StorySoundCheck from './StorySoundCheck.jsx';
import NavBar from './NavBar.jsx';
import { setHearingAid } from './group.js';
import { CheckIcon } from './icons.jsx';
import {
  AFTER, AWAKE, CHANGES, completedSetKeys, localDay, pickSet, playableSets, prepareItems, shuffled,
} from './playing.js';
import {
  listSessionsOn, markSessionEnded, saveAfter, saveSession,
} from './sessions.js';
import { loadStoryAudio, splitClips } from './storage.js';
import { setName, storiesInSet } from './stories.js';

// Playing a story set to the patient, in 4 steps, in the order of slides 26 and 27:
//   1. "Is Sam awake?": which signs of being awake the patient shows. With none, it suggests waiting,
//      but they can still go on.
//   2. "Get ready": a sound check and the checklist (hearing aid, told, earbuds, quiet room, out of view).
//   3. The set plays: one picked at random from the sets not yet played today, its stories shuffled.
//   4. Once it has played to the end: take the earbuds out, then "How is Sam now?", the questions
//      after a session (AFTER, and whether the patient became agitated).
// The session is saved when the set starts playing, marked as ended if it plays to the end, and
// given the answers to the questions after it (see sessions.js).
// `group` is the current care team; `onHearingAid(answer)` updates it once the hearing aid question
// is answered. `onDone(message)` and `onCancel()` leave the screen.
export default function PlaySession({ group, stories, onHearingAid, onDone, onCancel }) {
  const { name } = group; // the patient's name
  const [plan, setPlan] = useState(null); // { affect, setNumber, stories, day }, or { none: 'empty' | 'played' }
  const [clips, setClips] = useState(null); // the set's clips in playing order, once loaded
  const [step, setStep] = useState('awake'); // 'awake', 'prepare', 'playing', 'done' or 'after'
  const [hearingAid, setHearingAidAnswer] = useState(group.hearingAid); // undefined until answered
  const [checkingSound, setCheckingSound] = useState(false);
  const [prepared, setPrepared] = useState([]); // checklist keys ticked
  const [awake, setAwake] = useState([]); // signs of being awake ticked
  const [notAwake, setNotAwake] = useState(false); // asking whether to go on with no signs of being awake
  const [changes, setChanges] = useState({}); // after the session: AFTER key -> CHANGES key
  const [agitated, setAgitated] = useState(null); // after the session: true or false, once answered
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const saved = useRef(null); // the session being saved: a promise of its id
  const ended = useRef(null); // marking it as played to the end: a promise

  // Pick today's set and start loading its audio, so it's ready by the time the checklist is done.
  useEffect(() => {
    let cancelled = false;
    const day = localDay();
    listSessionsOn(group.id, day)
      .then((sessions) => {
        if (cancelled) return;
        const set = pickSet(playableSets(stories, completedSetKeys(sessions)));
        if (!set) {
          setPlan({ none: stories.length ? 'played' : 'empty' });
          return;
        }
        const order = shuffled(storiesInSet(stories, set.affect, set.setNumber));
        setPlan({ ...set, stories: order, day });
        return Promise.all(order.map(loadStoryAudio)).then((blobs) => {
          if (!cancelled) setClips(order.flatMap((story, i) => splitClips(story, blobs[i]).map((clip) => ({ ...clip, label: story.title }))));
        });
      })
      .catch((err) => {
        if (!cancelled) setError(`Could not get the set ready: ${err.message}`);
      });
    return () => {
      cancelled = true;
    };
  }, [group.id]);

  // The sound check plays a short chime, made in the browser, so it's ready right away.
  const soundCheck = useMemo(() => [{ blob: chimeWav(), duration: CHIME_DURATION }], []);

  const items = prepareItems(hearingAid === true);
  const needsAccommodation = hearingAid === true;
  const checklistItems = needsAccommodation ? items.filter(({ key }) => key !== 'soundCheck') : items;
  const storyClips = clips?.filter((clip, index) => index % 2 === 1 && clip.duration > 0 && clip.blob.size);
  const previewClip = storyClips?.find((clip) => clip.duration >= 8000)
    ?? storyClips?.reduce((longest, clip) => !longest || clip.duration > longest.duration ? clip : longest, null);
  const ready = hearingAid !== undefined && checklistItems.every((item) => prepared.includes(item.key))
    && (!needsAccommodation || !!previewClip);
  const answered = AFTER.every((behavior) => changes[behavior.key]) && agitated !== null;
  const set = plan && !plan.none ? setName(plan.affect, plan.setNumber) : '';

  function toggle(list, setList, key) {
    setList(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);
  }

  // Remember the hearing aid answer for the care team the first time, then go on.
  async function finishPreparing() {
    if (!ready) return;
    setError('');
    if (group.hearingAid === undefined) {
      setSaving(true);
      try {
        await setHearingAid(group.id, hearingAid);
      } catch (err) {
        setError(`Could not save the answer about a hearing aid: ${err.message}`);
        setSaving(false);
        return;
      }
      setSaving(false);
      onHearingAid(hearingAid);
    }
    if (needsAccommodation) setCheckingSound(true);
    else startPlaybackStep();
  }

  function startPlaybackStep() {
    setCheckingSound(false);
    setStep('playing');
    window.scrollTo(0, 0);
  }

  // With no signs of being awake, suggest waiting first; they can still go on.
  function finishAwake() {
    if (!awake.length && !notAwake) {
      setNotAwake(true);
      return;
    }
    setStep('prepare');
    window.scrollTo(0, 0);
  }

  // Saved once, the first time Play is tapped. Playing carries on if it can't be saved.
  function saveOnce() {
    if (saved.current) return;
    saved.current = saveSession(group.id, {
      affect: plan.affect,
      setNumber: plan.setNumber,
      day: plan.day,
      prepared: items.map((item) => item.key),
      awake: AWAKE.map((sign) => sign.key).filter((key) => awake.includes(key)),
    });
    saved.current.catch((err) => {
      saved.current = null;
      setError(`Could not save this session: ${err.message}. The set keeps playing.`);
    });
  }

  // Record on the saved session that the set played to the end. If that fails, saving the answers
  // after the session tries again, since they can only be added to an ended session.
  function markEnded() {
    ended.current = saved.current.then((id) => markSessionEnded(group.id, id));
    ended.current.catch(() => {
      ended.current = null;
    });
    return ended.current;
  }

  // The set played to the end: say so, and record it on the session once it's saved.
  function finish() {
    setStep('done');
    if (!saved.current) return; // the session couldn't be saved, and the error already says so
    markEnded().catch((err) => {
      setError(`Could not record that the set finished: ${err.message}`);
    });
  }

  // Save the answers to the questions after the session, then leave.
  async function finishAfter() {
    if (!answered) return;
    setError('');
    setSaving(true);
    try {
      const id = await saved.current;
      await (ended.current ?? markEnded());
      await saveAfter(group.id, id, { changes, agitated });
    } catch (err) {
      setError(`Could not save your answers: ${err.message}`);
      setSaving(false);
      return;
    }
    onDone(`Played ${set} to ${name}.`);
  }

  // Without a saved session, there's nowhere to save the answers.
  const unsaved = step === 'after' && !saved.current;

  const errorMessage = error && <p className="error" role="alert">{error}</p>;
  const stepNumber = { awake: 1, prepare: 2, playing: 3, done: 4, after: 4 }[step];
  const navBar = (
    <NavBar
      left={['awake', 'prepare', 'playing'].includes(step) && <button className="nav-button" onClick={onCancel}>Cancel</button>}
      title={set || 'Play stories'}
      subtitle={set && `Step ${stepNumber} of 4`}
    />
  );

  if (!plan) {
    return (
      <>
        {navBar}
        <main className="content">{errorMessage || <p className="lead">Picking today&apos;s set...</p>}</main>
      </>
    );
  }

  if (plan.none) {
    return (
      <>
        {navBar}
        <main className="content">
          <h1 className="page-title">{plan.none === 'empty' ? 'No stories to play yet' : "That's every set for today"}</h1>
          <p className="lead">
            {plan.none === 'empty'
              ? 'Record some stories first. Then you can play them here.'
              : `Every set with stories has been played to ${name} today. The next session is tomorrow.`}
          </p>
          <div className="actions">
            <button className="pill pill-primary" onClick={onCancel}>Back</button>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      {navBar}
      <main className="content">
        {step === 'awake' && (
          <>
            <h1 className="page-title">Is {name} awake?</h1>
            <p className="lead">Tick everything {name} is doing right now.</p>
            <Checklist
              label={`Signs ${name} is awake`}
              options={AWAKE}
              checked={awake}
              onToggle={(key) => {
                toggle(awake, setAwake, key);
                setNotAwake(false);
              }}
            />
            <div className="actions">
              {notAwake ? (
                <div className="confirm" role="alert">
                  <p>{name} may not be awake yet.</p>
                  <p className="card-text">
                    Try again in an hour or so, or gently wake {name} by calling their name or touching their arm.
                    If you can&apos;t, you can still go on.
                  </p>
                  <div className="buttons">
                    <button className="pill pill-primary" onClick={finishAwake}>Continue</button>
                    <button className="pill pill-white" onClick={onCancel}>Not now</button>
                  </div>
                </div>
              ) : (
                <button className="pill pill-primary" onClick={finishAwake}>Next</button>
              )}
            </div>
          </>
        )}

        {step === 'prepare' && (
          <>
            <h1 className="page-title">Get ready</h1>
            <p className="lead">Before you start, out of {name}&apos;s hearing, check each of these.</p>

            {group.hearingAid === undefined && (
              <HearingAidChoice name={name} value={hearingAid} onChange={setHearingAidAnswer} disabled={saving} />
            )}

            {!needsAccommodation && (
              <section className="card" aria-label="Sound check">
                <p className="card-text">
                  Put the earbuds in your own ears and play the sound check. Set the volume so it&apos;s clear and comfortable.
                </p>
                <ClipPlayer clips={soundCheck} compact title="Sound check" details="A short chime" />
              </section>
            )}

            <Checklist
              label="Before playing"
              options={checklistItems.map((item) => ({ key: item.key, label: item.label(name) }))}
              checked={prepared}
              onToggle={(key) => toggle(prepared, setPrepared, key)}
            />
            {errorMessage}
            <div className="actions">
              <button className="pill pill-primary" onClick={finishPreparing} disabled={!ready || saving}>
                {saving ? 'Saving...' : needsAccommodation ? 'Sound check' : 'Continue'}
              </button>
              {needsAccommodation && !previewClip && (
                <p className="footnote">{clips ? 'This set has no story audio to preview.' : 'Loading the story preview...'}</p>
              )}
              {!ready && <p className="footnote">Tick every item to continue.</p>}
            </div>
          </>
        )}

        {checkingSound && previewClip && (
          <StorySoundCheck clip={previewClip} onConfirm={startPlaybackStep} onCancel={() => setCheckingSound(false)} />
        )}

        {step === 'playing' && (
          <>
            <h1 className="page-title">Playing {set}</h1>
            <p className="lead">Tap play, then stay out of {name}&apos;s view until the set ends.</p>
            <section className={`session-card tint-${plan.affect}`} aria-label={set}>
              <ClipPlayer
                clips={clips}
                idleLabel={clips ? (plan.stories.length === 1 ? '1 story' : `${plan.stories.length} stories, in random order`) : 'Loading...'}
                onPlay={saveOnce}
                onEnd={finish}
                showLeft
              />
            </section>
            {errorMessage}
          </>
        )}

        {step === 'done' && (
          <>
            <h1 className="page-title">{set} is done</h1>
            <p className="lead">Take the earbuds out of {name}&apos;s ears. Then answer a few questions about how {name} is now.</p>
            {errorMessage}
            <div className="actions">
              <button
                className="pill pill-primary"
                onClick={() => {
                  setError(''); // saving the answers retries anything that failed
                  setStep('after');
                  window.scrollTo(0, 0);
                }}
              >
                Continue
              </button>
            </div>
          </>
        )}

        {step === 'after' && (
          <>
            <h1 className="page-title">How is {name} now?</h1>
            <p className="lead">Compared to before the stories, does {name} do each of these more, the same or less?</p>
            {AFTER.map((behavior) => (
              <Question
                key={behavior.key}
                id={behavior.key}
                label={behavior.label}
                options={CHANGES}
                value={changes[behavior.key]}
                onChange={(change) => setChanges({ ...changes, [behavior.key]: change })}
              />
            ))}
            <Question
              id="agitated"
              label={`Did ${name} become agitated?`}
              options={[{ key: true, label: 'Yes' }, { key: false, label: 'No' }]}
              value={agitated}
              onChange={setAgitated}
            />
            {agitated && (
              <p className="notice caution" role="status">
                Consider stopping the sessions for now, and check again each week whether {name} becomes agitated.
              </p>
            )}
            {unsaved && (
              <p className="error" role="alert">This session couldn&apos;t be saved, so these answers can&apos;t be saved either.</p>
            )}
            {errorMessage}
            <div className="actions">
              {unsaved ? (
                <button className="pill pill-primary" onClick={() => onDone(`Played ${set} to ${name}.`)}>Done</button>
              ) : (
                <>
                  <button className="pill pill-primary" onClick={finishAfter} disabled={!answered || saving}>
                    {saving ? 'Saving...' : 'Done'}
                  </button>
                  {!answered && <p className="footnote">Answer every question to finish.</p>}
                </>
              )}
            </div>
          </>
        )}
      </main>
    </>
  );
}

// One question with a few answers side by side, like More, Same and Less. `value` is the chosen
// option's key, or undefined or null before one is chosen.
function Question({ id, label, options, value, onChange }) {
  return (
    <section className="question">
      <span className="question-label" id={`${id}-label`}>{label}</span>
      <div className="segmented" role="radiogroup" aria-labelledby={`${id}-label`}>
        {options.map((option) => (
          <button key={String(option.key)} role="radio" aria-checked={value === option.key} onClick={() => onChange(option.key)}>
            {option.label}
          </button>
        ))}
      </div>
    </section>
  );
}

// A list of things to tick, each a big row that's easy to tap.
function Checklist({ label, options, checked, onToggle }) {
  return (
    <fieldset className="checklist">
      <legend className="sr-only">{label}</legend>
      {options.map(({ key, label: text }) => {
        const on = checked.includes(key);
        return (
          <label key={key} className={`check-row${on ? ' on' : ''}`}>
            <input type="checkbox" checked={on} onChange={() => onToggle(key)} />
            <span className="check-box" aria-hidden="true"><CheckIcon /></span>
            <span>{text}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
