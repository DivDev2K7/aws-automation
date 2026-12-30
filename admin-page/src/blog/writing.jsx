// The writing area: one page to type in, made with TipTap. It allows only what the SBG Journal can show.
import React, { useEffect, useRef, useState } from 'react'
import { Node, mergeAttributes } from '@tiptap/core'
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Heading } from '@tiptap/extension-heading'
import { ListItem } from '@tiptap/extension-list'
import { Placeholder } from '@tiptap/extensions'
import { LIMITS, isUpload } from './content'
import { isAddress } from './marks'
import { pictureUrl } from './picture'

// A small input inside the page, for a detail such as a caption. The form around the page locks it during a save. It keeps its own text so the cursor never jumps.
function Detail({ value, onChange, label, ...props }) {
  const [text, setText] = useState(value ?? '')
  const typing = useRef(false)
  useEffect(() => { if (!typing.current) setText(value ?? '') }, [value])
  return (
    <label className="write-detail" contentEditable={false}>
    <span>{label}</span>
    <input
      className="studio-input"
      value={text}
      aria-label={label}
      placeholder={label}
      autoComplete="off"
      onFocus={() => (typing.current = true)}
      onBlur={() => (typing.current = false)}
      onChange={(e) => { setText(e.target.value); onChange(e.target.value) }}
      {...props}
    />
    </label>
  )
}

function Box({ name, className, deleteNode, children }) {
  return (
    <NodeViewWrapper className={`write-box ${className}`} data-testid={`write-${className}`}>
      <div className="write-box-top" contentEditable={false}>
        <span>{name}</span>
        <button type="button" onClick={deleteNode} aria-label={`Remove ${name.toLowerCase()}`}>Remove</button>
      </div>
      {children}
    </NodeViewWrapper>
  )
}
const short = { maxLength: LIMITS.short }
const views = {
  quote: (p) => (
    <Box name="Quote" className="quote" {...p}>
      <NodeViewContent className="write-text" />
      <Detail label="Who said it (optional)" value={p.node.attrs.cite} onChange={(cite) => p.updateAttributes({ cite })} {...short} />
    </Box>
  ),
  note: (p) => <Box name="Note" className="note" {...p}><NodeViewContent className="write-text" /></Box>,
  qa: (p) => (
    <Box name="Question and answer" className="qa" {...p}>
      <Detail label="Question" value={p.node.attrs.q} onChange={(q) => p.updateAttributes({ q })} {...short} />
      <NodeViewContent className="write-text" />
    </Box>
  ),
  codeBlock: (p) => (
    <Box name="Code" className="code" {...p}>
      <Detail label="Language, for example python" value={p.node.attrs.lang} onChange={(lang) => p.updateAttributes({ lang })} maxLength={30} />
      <pre><NodeViewContent as="code" /></pre>
      <Detail label="Caption (optional)" value={p.node.attrs.caption} onChange={(caption) => p.updateAttributes({ caption })} {...short} />
    </Box>
  ),
  picture: (p) => {
    const { media, alt, caption } = p.node.attrs
    return (
      <Box name="Picture" className="picture" {...p}>
        <img src={pictureUrl(media)} alt={alt || 'Picture in the blog'} draggable={false} contentEditable={false} />
        {isUpload(media) && <Detail label="Describe the picture, for people who cannot see it" value={alt} aria-invalid={!alt.trim()} data-problem={alt.trim() ? undefined : ''} onChange={(text) => p.updateAttributes({ alt: text })} {...short} />}
        <Detail label="Caption (optional)" value={caption} onChange={(text) => p.updateAttributes({ caption: text })} {...short} />
      </Box>
    )
  },
}

const node = (name, tag, attributes, more) =>
  Node.create({
    name,
    group: 'block',
    content: 'inline*',
    defining: true,
    addAttributes: () => Object.fromEntries(attributes.map((a) => [a, { default: '', parseHTML: (el) => el.getAttribute('data-' + a) ?? '', renderHTML: (attrs) => ({ ['data-' + a]: attrs[a] }) }])),
    parseHTML: () => [{ tag }],
    renderHTML: ({ HTMLAttributes }) => [tag.replace(/\[.*/, ''), mergeAttributes({ ['data-' + name]: '' }, HTMLAttributes), 0],
    addNodeView: () => ReactNodeViewRenderer(views[name]),
    ...more,
  })
const picture = node('picture', 'img[data-media]', ['media', 'alt', 'caption'], {
  content: '',
  atom: true,
  draggable: true,
  renderHTML: ({ HTMLAttributes }) => ['img', HTMLAttributes],
})
const code = node('codeBlock', 'pre', ['lang', 'caption'], {
  content: 'text*',
  marks: '',
  code: true,
  parseHTML: () => [{ tag: 'pre', preserveWhitespace: 'full' }],
  // Enter makes a new line; Enter on an empty last line leaves the code.
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { $from, empty } = editor.state.selection
        if ($from.parent.type.name !== 'codeBlock') return false
        const text = $from.parent.textContent
        if (empty && $from.parentOffset === $from.parent.content.size && text.endsWith('\n'))
          return editor.chain().command(({ tr }) => { tr.delete($from.pos - 1, $from.pos); return true }).exitCode().run()
        return editor.commands.insertContent('\n', { parseOptions: { preserveWhitespace: 'full' } })
      },
    }
  },
})

export const extensions = [
  StarterKit.configure({
    heading: false, blockquote: false, codeBlock: false, hardBreak: false, horizontalRule: false, listItem: false, strike: false, underline: false,
    link: { openOnClick: false, defaultProtocol: 'https', isAllowedUri: (url) => isAddress(url), HTMLAttributes: { target: null, rel: null } },
  }),
  // The website has one size of heading, so pasted ones of any size become that.
  Heading.extend({ parseHTML: () => [1, 2, 3, 4, 5, 6].map((n) => ({ tag: 'h' + n, attrs: { level: 2 } })) }).configure({ levels: [2] }),
  ListItem.extend({ content: 'paragraph' }),
  node('quote', 'blockquote', ['cite']),
  node('note', 'aside', []),
  node('qa', 'div[data-qa]', ['q']),
  code,
  picture,
  Placeholder.configure({
    showOnlyCurrent: false,
    placeholder: ({ editor, node: n }) => ({ quote: 'The quote', note: 'The note', qa: 'The answer', codeBlock: 'Type or paste the code', heading: 'Heading' })[n.type.name] ?? (editor.isEmpty ? 'Write your blog here…' : ''),
  }),
]

const Icon = ({ d }) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
const icons = {
  undo: <Icon d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />,
  redo: <Icon d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />,
  code: <Icon d="m8 7-5 5 5 5M16 7l5 5-5 5" />,
  link: <Icon d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700L12 17" />,
  bullets: <Icon d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  numbers: <Icon d="M10 6h11M10 12h11M10 18h11M4 4v4M3.500 14.500h2L3.500 18h2" />,
  picture: <Icon d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01" />,
}

// `at` is what the cursor is in; `on` runs a command and goes back to the text.
export function Toolbar({ editor, at, busy, onPicture }) {
  const [address, setAddress] = useState(null) // the link being typed, or null
  const [wrong, setWrong] = useState(false)
  const field = useRef(null)
  useEffect(() => { if (address !== null) field.current?.focus() }, [address !== null])
  const on = (run) => () => run(editor.chain().focus()).run()
  const Tool = ({ label, active, children, ...props }) => (
    <button type="button" className="write-tool" title={label} aria-label={label} aria-pressed={active} disabled={busy} {...props} onMouseDown={(e) => e.preventDefault()}>{children}</button>
  )
  function link(e) {
    e?.preventDefault()
    const typed = address.trim()
    const href = !typed || /^[a-z]+:/i.test(typed) ? typed : typed.includes('@') && !typed.includes('/') ? 'mailto:' + typed : 'https://' + typed
    if (href && !isAddress(href)) return setWrong(true)
    const chain = editor.chain().focus()
    if (!href) chain.extendMarkRange('link').unsetLink().run()
    else if (editor.state.selection.empty && !at.link) chain.insertContent([{ type: 'text', text: typed, marks: [{ type: 'link', attrs: { href } }] }]).run()
    else chain.extendMarkRange('link').setLink({ href }).run()
    setAddress(null)
  }
  const box = (type) => on((c) => (at[type] ? c.setNode('paragraph') : at.list ? c.clearNodes().setNode(type) : c.setNode(type)))
  return (
    <div className="write-tools">
      <div className="write-tools-row" role="toolbar" aria-label="Formatting">
        {Tool({ label: 'Undo', disabled: busy || !at.canUndo, onClick: on((c) => c.undo()), children: icons.undo })}
        {Tool({ label: 'Redo', disabled: busy || !at.canRedo, onClick: on((c) => c.redo()), children: icons.redo })}
        <i />
        {Tool({ label: 'Heading', active: at.heading, onClick: box('heading'), children: 'Heading' })}
        {Tool({ label: 'Bold', active: at.bold, onClick: on((c) => c.toggleBold()), children: <b>B</b> })}
        {Tool({ label: 'Italic', active: at.italic, onClick: on((c) => c.toggleItalic()), children: <em>I</em> })}
        {Tool({ label: 'Link', active: at.link, onClick: () => { setWrong(false); setAddress(address === null ? editor.getAttributes('link').href ?? '' : null) }, children: icons.link })}
        {Tool({ label: 'Code words', active: at.code, onClick: on((c) => c.toggleCode()), children: icons.code })}
        <i />
        {Tool({ label: 'Bullet list', active: at.bulletList, onClick: on((c) => c.toggleBulletList()), children: icons.bullets })}
        {Tool({ label: 'Numbered list', active: at.orderedList, onClick: on((c) => c.toggleOrderedList()), children: icons.numbers })}
        {Tool({ label: 'Picture', onClick: onPicture, children: icons.picture })}
        <i />
        {Tool({ label: 'Quote', active: at.quote, onClick: box('quote'), children: 'Quote' })}
        {Tool({ label: 'Note', active: at.note, onClick: box('note'), children: 'Note' })}
        {Tool({ label: 'Question and answer', active: at.qa, onClick: box('qa'), children: 'Q&A' })}
        {Tool({ label: 'Code block', active: at.codeBlock, onClick: box('codeBlock'), children: 'Code' })}
      </div>
      {address !== null && (
        <form className="write-link" onSubmit={link}>
          <input ref={field} className="studio-input" aria-label="Link address" aria-invalid={wrong} placeholder="https://" value={address} onChange={(e) => { setWrong(false); setAddress(e.target.value) }} onKeyDown={(e) => { if (e.key === 'Escape') { setAddress(null); editor.commands.focus() } }} />
          <button type="submit" className="studio-btn studio-btn-secondary">{at.link && !address.trim() ? 'Remove link' : 'Add link'}</button>
          {wrong && <p className="quiz-help is-error" role="alert">Use a web address or an email address.</p>}
        </form>
      )}
    </div>
  )
}

const KINDS = ['heading', 'bold', 'italic', 'link', 'code', 'bulletList', 'orderedList', 'quote', 'note', 'qa', 'codeBlock']
export function whereIs(editor) {
  if (!editor) return {}
  const at = Object.fromEntries(KINDS.map((k) => [k, editor.isActive(k)]))
  return { ...at, list: at.bulletList || at.orderedList, canUndo: editor.can().undo(), canRedo: editor.can().redo() }
}
