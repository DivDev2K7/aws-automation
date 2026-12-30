import React, { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { Button, ConfirmButton, Field } from '../quiz/parts'
import { LIMITS, findProblems, findTooLong, isUpload, readingMinutes, tidyBlog } from './content'
import { toBody, toDocument } from './document'
import Preview from './Preview'
import { pictureUrl, uploadPicture } from './picture'
import { Toolbar, extensions, whereIs } from './writing'

function Picture({ id, label, value, alt, onPicture, onAlt, error, setProblem }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  async function choose(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setProblem('')
    setBusy(true)
    try {
      onPicture(await uploadPicture(file))
    } catch (err) {
      setProblem(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="blog-picture">
      {value && <img src={pictureUrl(value)} alt={alt || 'Chosen picture'} />}
      <div className="quiz-actions">
        <Button disabled={busy} onClick={() => input.current.click()} aria-label={`${value ? 'Change' : 'Choose'} ${label}`}>
          {busy ? 'Uploading…' : value ? 'Change picture' : 'Choose picture'}
        </Button>
        {value && <Button disabled={busy} onClick={() => onPicture('')} aria-label={`Remove ${label}`}>Remove picture</Button>}
        <input ref={input} type="file" accept="image/*" hidden onChange={choose} data-testid={`${id}-file`} />
      </div>
      {isUpload(value) && (
        <Field id={`${id}-alt`} label="Describe the picture" maxLength={LIMITS.short} value={alt ?? ''} onChange={(e) => onAlt(e.target.value)} hint="Read out to people who cannot see it" error={error} />
      )}
    </div>
  )
}

const isWord = (file) => /\.docx?$/i.test(file.name)
const hasFiles = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files')

// Upload a Word file: ask what to do with writing that is already there, load it, then say what came in.
function WordFile({ word, busy, started, onFile, onAnswer, onRestore, onClose }) {
  const input = useRef(null)
  if (word?.step === 'ask')
    return (
      <section className="blog-word" aria-label="Word file" data-testid="blog-word">
        <p><b>You have already started this blog.</b> What should happen to it?</p>
        <div className="quiz-actions">
          <Button autoFocus onClick={() => onAnswer('replace')}>Replace it</Button>
          <Button onClick={() => onAnswer('add')}>Add to the end</Button>
          <Button onClick={onClose}>Cancel</Button>
        </div>
      </section>
    )
  if (word?.step === 'done')
    return (
      <section className="blog-word is-done" aria-label="Word file" role="status" data-testid="blog-word">
        <p><b>“{word.name}” is loaded.</b> This is how it will look. Click anywhere to change it.</p>
        {word.notes.length > 0 && <ul>{word.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        <div className="quiz-actions">
          <Button onClick={onClose}>OK</Button>
          <Button disabled={busy} onClick={onRestore}>Undo upload</Button>
        </div>
      </section>
    )
  return (
    <section className="blog-word" aria-label="Word file" data-testid="blog-word">
      <p role="status">{word?.step === 'reading' ? <b>{word.text}</b> : started ? 'Have more of it in Word?' : <><b>Already written it in Word?</b> Upload the file, or drop it here, and its text and pictures appear below.</>}</p>
      <Button disabled={busy || word?.step === 'reading'} onClick={() => input.current.click()}>Upload Word file</Button>
      <input ref={input} type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden data-testid="blog-word-file" onChange={(e) => { const [file] = e.target.files; e.target.value = ''; if (file) onFile(file) }} />
    </section>
  )
}

export default function Editor({ draft, topics, busy: saving, problem, setProblem, update, onSave, onRemove, onNew }) {
  const { values, saved } = draft
  const [preview, setPreview] = useState(false)
  const [tried, setTried] = useState(null) // the last button pressed: its missing fields stay marked until filled in
  const [word, setWord] = useState(null) // the Word upload: { step: 'ask' | 'reading' | 'done', ... }
  const [adding, setAdding] = useState(false) // a picture is on its way into the text
  const formRef = useRef(null)
  const pictureRef = useRef(null)
  const alive = useRef(true)
  const busy = saving || adding || word?.step === 'reading'
  const blog = tidyBlog({ ...values, tags: values.tags.split(',') })
  const tooLong = findTooLong(values.body)
  const errors = tried ? findProblems(blog, topics, tried === 'publish') : {}
  if (tried && tooLong) errors.body = tooLong
  const set = (key) => (e) => update({ [key]: e.target.value })
  const focusOn = (selector) => requestAnimationFrame(() => formRef.current?.querySelector(selector)?.focus())

  const handlers = useRef({})
  const editor = useEditor({
    extensions,
    content: toDocument(values.body),
    shouldRerenderOnTransaction: false,
    onUpdate: ({ editor: e }) => handlers.current.changed(toBody(e.getJSON())),
    editorProps: {
      attributes: { class: 'write-page', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Blog text' },
      // Copied text is kept as text; only a picture copied by itself is uploaded.
      handlePaste: (view, e) => {
        const html = e.clipboardData?.getData('text/html') ?? ''
        const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'))
        if (!files.length || e.clipboardData.getData('text/plain').trim() || new DOMParser().parseFromString(html, 'text/html').body.textContent.trim()) return false
        handlers.current.addPictures(files)
        return true
      },
      handleDrop: (view, e, slice, moved) => {
        const files = [...(e.dataTransfer?.files ?? [])]
        if (moved || !files.length) return false
        const at = view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos
        if (!files.some(isWord)) handlers.current.addPictures(files, at)
        return !files.some(isWord)
      },
    },
  })
  const at = useEditorState({ editor, selector: ({ editor: e }) => whereIs(e) })
  useEffect(() => { editor?.setEditable(!busy, false) }, [editor, busy])
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  handlers.current = {
    changed: (body) => update({ body }),
    async addPictures(files, at) {
      setProblem('')
      setAdding(true)
      try {
        for (const file of files) {
          const media = await uploadPicture(file)
          if (!alive.current) return
          const node = { type: 'picture', attrs: { media, alt: '', caption: '' } }
          const { $to } = editor.state.selection
          const place = Math.min(at ?? ($to.depth ? $to.after(1) : $to.pos), editor.state.doc.content.size)
          // An empty line is used up instead of being left above the picture.
          const empty = at === undefined && $to.depth === 1 && $to.parent.type.name === 'paragraph' && !$to.parent.content.size
          editor.commands.insertContentAt(empty ? { from: $to.before(1), to: $to.after(1) } : place, node)
        }
      } catch (error) {
        if (alive.current) setProblem(error.message)
      } finally {
        if (alive.current) setAdding(false)
      }
    },
  }

  const started = Boolean(values.title.trim() || values.dek.trim() || values.image || blog.body.length)
  const chooseWord = (file) => {
    if (busy) return
    setProblem('')
    setPreview(false)
    if (started) setWord({ step: 'ask', file })
    else load(file, 'replace')
  }
  async function load(file, how) {
    setWord({ step: 'reading', text: 'Reading the file…' })
    const before = values
    try {
      const { loadWord } = await import('./word')
      const { meta, body, notes } = await loadWord(file, { upload: uploadPicture, onProgress: (n, of) => alive.current && setWord({ step: 'reading', text: `Adding picture ${n} of ${of}…` }) })
      if (!alive.current) return
      if (!body.length && !meta.title) throw new Error('There is no text in this Word file.')
      const topic = topics.find((t) => t.name.toLowerCase() === meta.topic.toLowerCase())?.id
      const found = Object.fromEntries(Object.entries({ ...meta, topic }).filter(([, v]) => v))
      // Adding to a blog never changes what was already filled in.
      const next = how === 'replace'
        ? { title: '', dek: '', tags: '', image: '', imageAlt: '', topic: values.topic, author: values.author, ...found, body }
        : { body: [...before.body, ...body] }
      editor.commands.setContent(toDocument(next.body), { emitUpdate: false })
      update(next)
      setTried(null)
      setWord({ step: 'done', name: file.name, notes, before })
    } catch (error) {
      if (!alive.current) return
      setWord(null)
      setProblem(error.message)
    }
  }
  function restore() {
    editor.commands.setContent(toDocument(word.before.body), { emitUpdate: false })
    update(word.before)
    setWord(null)
  }

  function save(action) {
    setTried(action)
    if (tooLong || Object.keys(findProblems(blog, topics, action === 'publish')).length) {
      setPreview(false)
      requestAnimationFrame(() => focusOn('[aria-invalid=true], [data-problem]'))
      return
    }
    onSave(action, blog)
  }

  const pending = saved?.changed || draft.dirty
  const state = !saved
    ? 'Not saved yet'
    : saved.live
      ? pending ? 'On the website, with changes not published' : 'On the website'
      : (saved.original ? 'The original is on the website, this draft is not' : 'Draft, not on the website') + (draft.dirty ? ', with unsaved changes' : '')
  const site = import.meta.env.VITE_MAIN_SITE_URL?.trim().replace(/\/$/, '')
  return (
    <div
      ref={formRef}
      onDragOver={(e) => hasFiles(e) && e.preventDefault()}
      onDrop={(e) => {
        if (!hasFiles(e)) return
        e.preventDefault()
        const file = [...e.dataTransfer.files].find(isWord)
        if (file) chooseWord(file)
      }}
    >
      <div className="quiz-question-top">
        <p className="quiz-summary" data-testid="blog-state">{state}</p>
        <div className="quiz-actions">
          <Button aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Back to writing' : 'Preview'}</Button>
          {saved?.live && site && <a className="studio-btn studio-btn-secondary" href={`${site}/journal/stories/${saved.slug}`} target="_blank" rel="noreferrer">View on website</a>}
        </div>
      </div>
      {preview && <Preview blog={blog} topics={topics} />}
      <div hidden={preview}>
        <WordFile
          word={word}
          busy={busy}
          started={started}
          onFile={chooseWord}
          onAnswer={(how) => load(word.file, how)}
          onRestore={restore}
          onClose={() => setWord(null)}
        />
        <fieldset className="blog-form blog-desk" disabled={busy}>
          <div className="blog-main">
            <div className="blog-title">
              <Field id="blog-title" label="Title" placeholder="Title" maxLength={LIMITS.title} value={values.title} onChange={set('title')} error={errors.title} />
            </div>
            <div className={'write' + (errors.body ? ' is-wrong' : '')} data-testid="blog-write">
              {editor && <Toolbar editor={editor} at={at} busy={busy || word?.step === 'ask'} onPicture={() => pictureRef.current.click()} />}
              <EditorContent editor={editor} />
            </div>
            <input ref={pictureRef} type="file" accept="image/*" multiple hidden data-testid="blog-picture-file" onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; if (files.length) handlers.current.addPictures(files) }} />
            <p className={'quiz-help' + (errors.body ? ' is-error' : '')} data-problem={errors.body ? '' : undefined} tabIndex={errors.body ? -1 : undefined}>
              {errors.body || (adding ? 'Adding the picture…' : `${readingMinutes(blog.body)} min read`)}
            </p>
          </div>
          <aside className="blog-side" aria-label="Blog settings">
            <Field id="blog-dek" label="Summary" as="textarea" rows={3} maxLength={LIMITS.dek} value={values.dek} onChange={set('dek')} hint="One or two sentences, shown under the title" error={errors.dek} />
            <Field id="blog-author" label="Author" maxLength={LIMITS.author} value={values.author} onChange={set('author')} error={errors.author} />
            <Field id="blog-topic" label="Topic" as="select" value={values.topic} onChange={set('topic')} error={errors.topic}>
              <option value="">Choose</option>
              {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Field>
            <Field id="blog-tags" label="Tags" value={values.tags} onChange={set('tags')} hint={`Up to ${LIMITS.tags}, with commas between`} />
            <section className="blog-block" aria-label="Cover picture">
              <h3>Cover picture <span>optional</span></h3>
              <Picture id="blog-cover" label="cover picture" value={values.image} alt={values.imageAlt} error={errors.imageAlt} setProblem={setProblem} onPicture={(image) => update({ image, imageAlt: '' })} onAlt={(imageAlt) => update({ imageAlt })} />
            </section>
          </aside>
        </fieldset>
      </div>
      {problem && <p className="quiz-problem" role="alert">{problem}</p>}
      <div className="quiz-publish">
        <div className="quiz-actions">
          <Button disabled={busy} onClick={() => save('draft')}>{busy ? 'Saving…' : 'Save draft'}</Button>
          <ConfirmButton look="primary" disabled={busy} confirm="Confirm publish" onConfirm={() => save('publish')}>{saved?.live ? 'Publish changes' : 'Publish'}</ConfirmButton>
          {saved?.live && saved.version && !saved.original && <ConfirmButton disabled={busy} confirm="Confirm take off" onConfirm={() => onRemove('unpublish')}>Take off website</ConfirmButton>}
          {saved?.version && (
            <ConfirmButton disabled={busy} confirm={saved.original ? 'Lose all changes?' : 'Confirm delete'} onConfirm={() => onRemove('delete')}>
              {saved.original ? 'Go back to original' : 'Delete blog'}
            </ConfirmButton>
          )}
          {saved && !draft.dirty && <Button disabled={busy} onClick={onNew}>New blog</Button>}
        </div>
        <p>Publishing puts the blog on the main website for everyone.</p>
      </div>
    </div>
  )
}
