import React, { useLayoutEffect, useRef } from 'react';
import { Save, Sparkles, X } from 'lucide-react';

const nativeModal = typeof window.HTMLDialogElement?.prototype.showModal === 'function';

export default function NoteDialog({ note, onText, onSave, onDismiss, opener, onAdvice, aiEnabled, loading, response }) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const viewport = window.visualViewport;
    const fitViewport = () => {
      const height = viewport?.height ?? window.innerHeight;
      dialog.style.setProperty('--viewport-height', height + 'px');
      dialog.style.setProperty('--viewport-center', ((viewport?.offsetTop ?? 0) + height / 2) + 'px');
    };
    const keepFocus = event => {
      if (!dialog.contains(event.target)) inputRef.current.focus({ preventScroll: true });
    };
    fitViewport();
    (viewport ?? window).addEventListener('resize', fitViewport);
    viewport?.addEventListener('scroll', fitViewport);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (nativeModal) dialog.showModal();
    else {
      dialog.setAttribute('open', '');
      document.addEventListener('focusin', keepFocus);
    }
    inputRef.current.focus({ preventScroll: true });
    return () => {
      (viewport ?? window).removeEventListener('resize', fitViewport);
      viewport?.removeEventListener('scroll', fitViewport);
      document.removeEventListener('focusin', keepFocus);
      document.body.style.overflow = originalOverflow;
      if (nativeModal) dialog.close();
      else dialog.removeAttribute('open');
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [opener]);

  function keepTabInside(event) {
    if (!nativeModal && event.key === 'Escape') {
      event.preventDefault();
      onDismiss();
      return;
    }
    if (event.key !== 'Tab') return;
    const controls = dialogRef.current.querySelectorAll('button:not(:disabled), textarea');
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const panel = (
    <dialog ref={dialogRef} className="note-dialog" role="dialog" aria-modal="true" aria-labelledby="note-heading" onKeyDown={keepTabInside}
      onCancel={event => { event.preventDefault(); onDismiss(); }}>
      <header>
        <div><span>{note.taskTitle}</span><h2 id="note-heading">学习笔记与难点</h2></div>
        <button className="icon-action" onClick={onDismiss} aria-label="关闭笔记"><X size={19} /></button>
      </header>
      <div className="note-body">
        <textarea ref={inputRef} aria-label="学习笔记" value={note.text} onChange={event => onText(event.target.value)}
          placeholder="写下一处难点，或下次想再练的内容。" rows={5} />
        <button className="advice-action" onClick={onAdvice} disabled={!aiEnabled || loading || !note.text.trim()}>
          <Sparkles size={15} aria-hidden="true" />
          {!aiEnabled ? 'AI 导师未配置' : loading ? '正在获取学习建议…' :
            note.taskType === '词汇' ? 'AI 生成词汇例句' : note.taskType === '写作' ? 'AI 拓展写作思路' : '获取 AI 学习建议'}
        </button>
        {response && <div className="advice-result" aria-live="polite"><h3>学习建议</h3><p>{response}</p></div>}
        {note.conflict && <p role="alert" className="note-conflict">另一标签页已保存：{note.original || '（空笔记）'}。你的草稿仍在输入框中，请核对后再保存。</p>}
        {note.error && <p role="alert">{note.error}</p>}
      </div>
      <footer><button className="primary-action" onClick={onSave}><Save size={17} aria-hidden="true" />{note.conflict ? '确认以当前草稿保存' : '保存笔记'}</button></footer>
    </dialog>
  );
  return nativeModal ? panel : <div className="note-backdrop">{panel}</div>;
}
