import { useEffect, useMemo, useRef, useState } from 'react';
import ClipPlayer from './ClipPlayer.jsx';

const PREVIEW_MS = 8000;

export default function StorySoundCheck({ clip, onConfirm, onCancel }) {
  const dialog = useRef(null);
  const [heardPreview, setHeardPreview] = useState(false);
  const preview = useMemo(() => [{
    ...clip,
    duration: Math.min(clip.duration, PREVIEW_MS),
    endAt: PREVIEW_MS,
  }], [clip]);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="guide sound-check-dialog" aria-labelledby="sound-check-title" onClose={onCancel}>
      <div className="guide-inner">
        <h2 id="sound-check-title" className="page-title">Sound check</h2>
        <p className="card-text">Play a short sample from this set. Adjust the volume until the story sounds clear and comfortable. You can replay the sample to check again.</p>
        <ClipPlayer compact title="Story preview" clips={preview} onEnd={() => setHeardPreview(true)} />
        <div className="buttons">
          <button className="pill pill-primary" disabled={!heardPreview} onClick={onConfirm}>Volume is comfortable</button>
          <button className="pill pill-white" onClick={() => dialog.current.close()}>Back</button>
        </div>
      </div>
    </dialog>
  );
}
