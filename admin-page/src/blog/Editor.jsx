import React, { useDeferredValue, useRef, useState } from 'react'
import { CheckIcon } from '../icons'
import { Button, ConfirmButton, Field } from '../quiz/parts'
import { useMediaQuery } from '../StudioShell'
import { BLOCKS, LIMITS, findProblems, isUpload, tidyBlog } from './content'
import Preview from './Preview'
import { pictureUrl, uploadPicture } from './picture'

let count = 0
export const newBlock = (type, from) => ({ key: ++count, type, ...structuredClone(BLOCKS[type].blank), ...from })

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
        {value && <Button look="quiet-danger" disabled={busy} onClick={() => onPicture('')} aria-label={`Remove ${label}`}>Remove picture</Button>}
        <input ref={input} type="file" accept="image/*" hidden onChange={choose} data-testid={`${id}-file`} />
      </div>
      {isUpload(value) && (
        <Field id={`${id}-alt`} label="Describe the picture" maxLength={LIMITS.short} value={alt ?? ''} onChange={(e) => onAlt(e.target.value)} hint="Read out to people who cannot see it" error={error} />
      )}
    </div>
  )
}

function BlockFields({ block: b, id, set, setProblem }) {
  const text = (key, label, more) => <Field id={`${id}-${key}`} label={label} value={b[key] ?? ''} onChange={(e) => set({ [key]: e.target.value })} {...more} />
  switch (b.type) {
    case 'text': return text('text', 'Text', { as: 'textarea', rows: 5, hint: 'An empty line starts a new paragraph.' })
    case 'heading': return text('text', 'Heading', { maxLength: LIMITS.short })
    case 'note': return text('text', 'Note', { as: 'textarea', rows: 2, maxLength: LIMITS.text })
    case 'quote': return <>{text('text', 'Quote', { as: 'textarea', rows: 2, maxLength: LIMITS.text })}{text('cite', 'Who said it (optional)', { maxLength: LIMITS.short })}</>
    case 'qa': return <>{text('q', 'Question', { maxLength: LIMITS.short })}{text('a', 'Answer', { as: 'textarea', rows: 3, maxLength: LIMITS.text })}</>
    case 'code': return <>{text('lang', 'Language', { maxLength: 30 })}{text('code', 'Code', { as: 'textarea', rows: 6, maxLength: LIMITS.text, spellCheck: false })}{text('caption', 'Caption (optional)', { maxLength: LIMITS.short })}</>
    case 'image': return (
      <>
        <Picture id={id} label="picture in the blog" value={b.media} alt={b.alt} onPicture={(media) => set({ media, alt: '' })} onAlt={(alt) => set({ alt })} setProblem={setProblem} />
        {text('caption', 'Caption (optional)', { maxLength: LIMITS.short })}
      </>
    )
    case 'list': return (
      <>
        <Field id={`${id}-items`} label="List" as="textarea" rows={4} value={b.items.join('\n')} onChange={(e) => set({ items: e.target.value.split('\n') })} hint="One item on each line" />
        <label className="blog-check"><input type="checkbox" checked={Boolean(b.ordered)} onChange={(e) => set({ ordered: e.target.checked })} /> Number the items</label>
      </>
    )
    default: return null
  }
}

export default function Editor({ draft, topics, busy, problem, setProblem, update, onSave, onRemove, onNew }) {
  const { values, saved } = draft
  const isWide = useMediaQuery('(min-width: 1200px)')
  const [preview, setPreview] = useState(false)
  const [tried, setTried] = useState(null) // the last button pressed: its missing fields stay marked until filled in
  const formRef = useRef(null)
  const blog = tidyBlog({ ...values, tags: values.tags.split(',') })
  const deferredBlog = useDeferredValue(blog)
  const errors = tried ? findProblems(blog, topics, tried === 'publish') : {}
  const set = (key) => (e) => update({ [key]: e.target.value })
  const setBody = (change) => update((v) => ({ body: change(v.body) }))
  const focusOn = (selector) => requestAnimationFrame(() => formRef.current?.querySelector(selector)?.focus())

  function save(action) {
    setTried(action)
    if (Object.keys(findProblems(blog, topics, action === 'publish')).length) {
      setPreview(false)
      requestAnimationFrame(() => focusOn('[aria-invalid=true], [data-problem]'))
      return
    }
    onSave(action, blog)
  }
  function add(type) {
    const block = newBlock(type)
    setBody((body) => [...body, block])
    focusOn(`[data-block="${block.key}"] :is(input:not([type=file]), textarea, button.studio-btn-secondary:not([data-tool]))`)
  }
  const move = (i, by) =>
    setBody((body) => {
      const next = [...body]
      next.splice(i + by, 0, ...next.splice(i, 1))
      return next
    })

  const pending = saved?.changed || draft.dirty
  const state = !saved
    ? 'Not saved yet'
    : saved.live
      ? pending ? 'On the website, with changes not published' : 'On the website'
      : (saved.original ? 'The original is on the website, this draft is not' : 'Draft, not on the website') + (draft.dirty ? ', with unsaved changes' : '')
  const site = import.meta.env.VITE_MAIN_SITE_URL?.trim().replace(/\/$/, '')

  const formContent = (
    <fieldset className="editor-form studio-form-pad" disabled={busy}>
      <div className="editor-section">
        <h3>Story details</h3>
        <Field
          id="blog-title"
          label="Title"
          className="studio-input--headline"
          maxLength={LIMITS.title}
          value={values.title}
          onChange={set('title')}
          error={errors.title}
        />
        <Field
          id="blog-dek"
          label="Summary"
          as="textarea"
          rows={2}
          maxLength={LIMITS.dek}
          value={values.dek}
          onChange={set('dek')}
          hint="One or two sentences, shown under the title"
          error={errors.dek}
        />
        <div className="quiz-row">
          <Field id="blog-author" label="Author" maxLength={LIMITS.author} value={values.author} onChange={set('author')} error={errors.author} />
          <Field id="blog-topic" label="Topic" as="select" value={values.topic} onChange={set('topic')} error={errors.topic}>
            <option value="">Choose</option>
            {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Field>
          <Field id="blog-tags" label="Tags" value={values.tags} onChange={set('tags')} hint={`Up to ${LIMITS.tags}, with commas between`} />
        </div>
      </div>

      <section className="editor-section" aria-label="Cover picture">
        <h3>Cover picture <span>optional</span></h3>
        <Picture
          id="blog-cover"
          label="cover picture"
          value={values.image}
          alt={values.imageAlt}
          error={errors.imageAlt}
          setProblem={setProblem}
          onPicture={(image) => update({ image, imageAlt: '' })}
          onAlt={(imageAlt) => update({ imageAlt })}
        />
      </section>

      <div className="blog-blocks-group">
        <h3>Content</h3>
        {values.body.map((b, i) => {
          const name = `${BLOCKS[b.type].name} ${i + 1}`
          return (
            <section key={b.key} className="blog-block-item" data-block={b.key} data-testid="blog-block" aria-label={name}>
              <div className="blog-block-bar">
                <h4>{BLOCKS[b.type].name}</h4>
                <div className="quiz-actions">
                  <Button data-tool className="studio-btn-compact" disabled={i === 0} aria-label={`Move ${name} up`} onClick={() => move(i, -1)}>Up</Button>
                  <Button data-tool className="studio-btn-compact" disabled={i === values.body.length - 1} aria-label={`Move ${name} down`} onClick={() => move(i, 1)}>Down</Button>
                  <ConfirmButton data-tool look="quiet-danger" className="studio-btn-compact" confirm="Confirm" aria-label={`Remove ${name}`} skip={!tidyBlog({ body: [b] }).body.length} onConfirm={() => setBody((body) => body.filter((x) => x.key !== b.key))}>Remove</ConfirmButton>
                </div>
              </div>
              <BlockFields block={b} id={`block-${b.key}`} setProblem={setProblem} set={(change) => setBody((body) => body.map((x) => (x.key === b.key ? { ...x, ...change } : x)))} />
            </section>
          )
        })}
        {errors.body && <p className="quiz-help is-error" data-problem tabIndex={-1}>{errors.body}</p>}
        <div className="blog-add" role="group" aria-label="Add to the blog">
          <p>Add</p>
          {Object.entries(BLOCKS).map(([type, { name }]) => (
            <Button key={type} className="studio-btn-compact" disabled={values.body.length >= LIMITS.blocks} onClick={() => add(type)}>{name}</Button>
          ))}
        </div>
        <p className="quiz-help">In text you can write *emphasis*, `code` and [words](https://address) for a link.</p>
      </div>
    </fieldset>
  )

  return (
    <div ref={formRef}>
      {(!isWide || (saved?.live && site)) && (
        <div className="studio-page-head" style={{ marginBottom: 16 }}>
          <span className="quiz-summary" style={{ margin: 0 }}>{isWide ? 'Editing alongside live preview' : 'Switch to Preview to check formatting'}</span>
          <div className="quiz-actions">
            {!isWide && (
              <Button aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Back to writing' : 'Preview'}</Button>
            )}
            {saved?.live && site && (
              <a className="studio-btn studio-btn-secondary" href={`${site}/journal/stories/${saved.slug}`} target="_blank" rel="noreferrer">View on website</a>
            )}
          </div>
        </div>
      )}

      {isWide ? (
        <div className="editor-split">
          <div className="editor-pane-write">{formContent}</div>
          <aside className="editor-pane-preview" aria-label="Preview">
            <div className="editor-preview-head">
              <h3>Preview</h3>
              <span>Live</span>
            </div>
            <Preview blog={deferredBlog} topics={topics} />
          </aside>
        </div>
      ) : preview ? (
        <Preview blog={blog} topics={topics} />
      ) : (
        formContent
      )}

      {problem && <p className="quiz-problem" role="alert">{problem}</p>}

      <div className="studio-action-bar">
        <div className="studio-action-state">
          {saved && !pending && <CheckIcon />}
          <span data-testid="blog-state">{state}</span>
        </div>
        <div className="quiz-actions">
          {saved && !draft.dirty && <Button look="quiet" disabled={busy} onClick={onNew}>New blog</Button>}
          {saved?.version && (
            <ConfirmButton look="quiet-danger" disabled={busy} confirm={saved.original ? 'Lose all changes?' : 'Confirm delete'} onConfirm={() => onRemove('delete')}>
              {saved.original ? 'Go back to original' : 'Delete blog'}
            </ConfirmButton>
          )}
          {saved?.live && saved.version && !saved.original && (
            <ConfirmButton look="quiet-danger" disabled={busy} confirm="Confirm take off" onConfirm={() => onRemove('unpublish')}>Take off website</ConfirmButton>
          )}
          <Button disabled={busy} onClick={() => save('draft')}>{busy ? 'Saving…' : 'Save draft'}</Button>
          <ConfirmButton look="primary" disabled={busy} confirm="Confirm publish" onConfirm={() => save('publish')}>
            {saved?.live ? 'Publish changes' : 'Publish'}
          </ConfirmButton>
        </div>
      </div>
    </div>
  )
}
