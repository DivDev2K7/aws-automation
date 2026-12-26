# Makes the two Word files in docs/journal/: the empty form, and the sample that shows every feature.
# The sample's pictures of finished pages are in tools/journal/pictures; after changing the design, take them
# again with node tools/journal/pictures.mjs and run this a second time.
# Needs python-docx and Pillow. Run from the project folder: python prepare-journal-template.py
import io
from pathlib import Path
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from PIL import Image

INK, GREY, ORANGE = RGBColor(0x17, 0x13, 0x1D), RGBColor(0x6D, 0x65, 0x75), RGBColor(0xB8, 0x43, 0x00)
TOPICS = 'Build, Cloud, Campus, People or Opinion'
OUT = Path('docs/journal')

def shade(cell, colour):
    s = OxmlElement('w:shd'); s.set(qn('w:val'), 'clear'); s.set(qn('w:color'), 'auto'); s.set(qn('w:fill'), colour); cell._tc.get_or_add_tcPr().append(s)

def start():
    d = Document(); sec = d.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7); sec.left_margin = sec.right_margin = Cm(2.3); sec.top_margin = sec.bottom_margin = Cm(2)
    for name, size, colour, before, after in [('Normal', 11.5, INK, 0, 8), ('Title', 30, INK, 0, 4), ('Heading 1', 24, INK, 0, 8), ('Heading 2', 16, INK, 16, 5), ('Quote', 15, ORANGE, 8, 10), ('List Number', 11.5, INK, 0, 4), ('List Bullet', 11.5, INK, 0, 4)]:
        st = d.styles[name]; st.font.name = 'Georgia'; st.font.size = Pt(size); st.font.color.rgb = colour
        fonts = st.element.get_or_add_rPr().get_or_add_rFonts()
        for a in ('w:asciiTheme', 'w:hAnsiTheme', 'w:eastAsiaTheme', 'w:cstheme'): fonts.attrib.pop(qn(a), None)
        fonts.set(qn('w:hAnsi'), 'Georgia'); st.paragraph_format.space_before = Pt(before); st.paragraph_format.space_after = Pt(after)
    border = d.styles['Title'].element.pPr.find(qn('w:pBdr'))
    if border is not None: d.styles['Title'].element.pPr.remove(border)
    d.styles['Normal'].paragraph_format.line_spacing = 1.25
    d.styles['Heading 1'].paragraph_format.keep_with_next = True
    return d

def write(p, text, colour=None, bold=False, size=None):
    r = p.add_run(text); r.bold = bold or None
    if colour is not None: r.font.color.rgb = colour
    if size: r.font.size = Pt(size)
    return r

def box(d, name, rows, hint=''):
    t = d.add_table(rows=1, cols=2); t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER; t.autofit = False
    head = t.rows[0].cells[0].merge(t.rows[0].cells[1]); shade(head, '17131D'); p = head.paragraphs[0]
    write(p, name, RGBColor(0xFF, 0x99, 0x00), True, 12)
    if hint: write(p, ' (' + hint + ')', RGBColor(0xF6, 0xF1, 0xEA), size=10)
    for label, value in rows:
        a, b = t.add_row().cells; shade(a, 'F1ECE4'); write(a.paragraphs[0], label, bold=True, size=10.5)
        if isinstance(value, bytes):
            im = Image.open(io.BytesIO(value)); b.paragraphs[0].add_run().add_picture(io.BytesIO(value), width=Cm(min(8, 5.6 * im.width / im.height)))
            pr = b.paragraphs[0]._p.find('.//' + qn('wp:docPr')); pr.set('descr', label)
        else:
            for i, line in enumerate(value.split('\n')):
                p = b.paragraphs[0] if i == 0 else b.add_paragraph()
                code = label == 'Code' and not line.startswith('['); r = write(p, line, GREY if value.startswith('[') else None, size=10.5)
                if code: r.font.name = 'Consolas'; r._element.get_or_add_rPr().get_or_add_rFonts().set(qn('w:hAnsi'), 'Consolas')
                p.paragraph_format.space_after = Pt(0 if code else 3)
    for row in t.rows:
        pr = row._tr.get_or_add_trPr(); c = OxmlElement('w:cantSplit'); pr.append(c)
        if len(set(id(x._tc) for x in row.cells)) == 2:
            row.cells[0].width, row.cells[1].width = Cm(4.6), Cm(11.8)
        for c in row.cells:
            for p in c.paragraphs: p.paragraph_format.space_before = Pt(3); p.paragraph_format.line_spacing = 1.1
    t.columns[0].width, t.columns[1].width = Cm(4.6), Cm(11.8)
    for row in t.rows[:-1]: # keep a box on one page
        for c in row.cells:
            for p in c.paragraphs: p.paragraph_format.keep_with_next = True
    d.add_paragraph().paragraph_format.space_after = Pt(4)

def heading(d, text, prompt=False, new_page=True):
    h = d.add_heading(level=1); h.paragraph_format.page_break_before = new_page; write(h, text, GREY if prompt else None)

def art(name):
    b = io.BytesIO(); Image.open('public/journal-data/media/%s.webp' % name).convert('RGB').save(b, 'JPEG', quality=90); return b.getvalue()

def howto(d, text):
    p = d.add_paragraph(); write(p, text, GREY, size=10.5); p.paragraph_format.space_after = Pt(10); return p

BLOG = [('Your name', '[As it should be printed]'), ('Topic', '[Pick one: ' + TOPICS + ']'), ('One-line summary', '[What is it about? One sentence]'), ('Picture (optional)', '[Insert one picture here]'), ('What the picture shows', '[If there is a picture: a few words for readers who cannot see it]'), ('Who took or made it', '[If there is a picture. For example: Photo: Meera N.]'), ('Picture caption (optional)', '[A line to print on the picture]'), ('Big opening words (optional)', '[Up to 25 letters, printed huge instead of the picture]'), ('Tags (optional)', '[Search words with commas, for example: lambda, beginners]')]
COVER = [('Title', '[A short name for this month’s magazine]'), ('Month', '[For example: January 2027]'), ('About this issue', '[Two sentences that make someone want to open it]'), ('Cover picture', '[Insert a tall picture, at least 900 pixels wide]'), ('What the picture shows', '[A few words, for readers who cannot see it]'), ('Who took or made it', '[For example: Photo: Meera N.]'), ('Cover lines (optional)', '[Up to three, one per line. Otherwise the first two blog titles are used]'), ('Hello from the editors (optional)', '[A short note to readers, up to 130 words]'), ('Back cover words (optional)', '[A short goodbye]')]

def filled(rows, values):
    short = lambda k: k.replace(' (optional)', ''); unknown = set(values) - {short(k) for k, _ in rows}; assert not unknown, unknown
    return [(k, values[short(k)]) for k, _ in rows if short(k) in values]

def empty():
    d = start(); howto(d, 'Replace the grey words in [brackets], write your blog under the box, and send this file to the editor. Leave anything marked optional if you do not need it. Not sure how something works? Sample.docx shows all of it.')
    heading(d, '[Title of your blog]', True, False); box(d, 'BLOG', BLOG)
    write(d.add_paragraph(), '[Write your blog here. Around 300 words is perfect.]', GREY)
    howto(d, '[Want more pictures, code, a chart, an interview or a large quote? Find it in Sample.docx, copy it and paste it here.]')
    heading(d, 'For the editor only'); write(d.add_paragraph(), 'Writers can leave this page alone. The editor fills it in once a month, in any one of the files.')
    box(d, 'COVER', COVER); d.save(OUT / 'Empty form.docx')

def explain(d, title, text, shot):
    """A HOW TO box: read by people, skipped by the tool."""
    p = d.add_paragraph(); p.paragraph_format.page_break_before = True; p.paragraph_format.space_after = Pt(0); p.paragraph_format.line_spacing = Pt(2)
    t = d.add_table(rows=1, cols=2); t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER; t.autofit = False
    top = t.rows[0].cells[0].merge(t.rows[0].cells[1]); shade(top, '3A22A8'); write(top.paragraphs[0], 'HOW TO, ' + shot.replace('-', ' ') + ': ' + title, RGBColor(255, 255, 255), True, 12)
    a, b = t.add_row().cells; shade(a, 'E9E2FB'); shade(b, 'E9E2FB')
    for i, line in enumerate(text):
        p = a.paragraphs[0] if i == 0 else a.add_paragraph(); write(p, line, size=10.5); p.paragraph_format.space_after = Pt(5); p.paragraph_format.line_spacing = 1.1
    file = Path('tools/journal/pictures') / (shot + '.jpg'); p = b.paragraphs[0]; write(p, 'What it becomes:', bold=True, size=10); p.paragraph_format.space_after = Pt(4)
    if file.exists():
        w = 4.2 if shot == 'cover' else 8.6; jpg = io.BytesIO(); Image.open(file).save(jpg, 'JPEG', quality=85); b.add_paragraph().add_run().add_picture(jpg, width=Cm(w)); b.paragraphs[-1].paragraph_format.space_after = Pt(4); b._tc.find('.//' + qn('wp:docPr')).set('descr', 'The finished magazine page')
    for row in t.rows:
        row._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit'))
        for c in row.cells: c.paragraphs[0].paragraph_format.space_before = Pt(4)
    a.width, b.width = Cm(7.2), Cm(9.2); t.columns[0].width, t.columns[1].width = Cm(7.2), Cm(9.2); d.add_paragraph().paragraph_format.space_after = Pt(2)

def link(p, text, url):
    h = OxmlElement('w:hyperlink'); h.set(qn('r:id'), p.part.relate_to(url, 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink', is_external=True))
    r = p.add_run(text); r.font.color.rgb = ORANGE; r.underline = True; h.append(r._r); p._p.append(h)

def sample():
    d = start(); own = 'Illustration: SBG Journal'; para = d.add_paragraph
    hint = lambda t: howto(d, '[' + t + ']')
    def ask(q, a):
        for k, t in (('Q: ', q), ('A: ', a)): p = para(); write(p, k, ORANGE, True); write(p, t)
    def label(k, t): p = para(); write(p, k, ORANGE, True); write(p, t)
    def many(style, *items):
        for t in items: para(t, style=style)
    para('Sample: everything a blog can do', style='Title')
    para('This file holds six short blogs, and each one shows a different feature by using it. Purple HOW TO boxes and grey lines in [brackets] are explanations. They are never printed.')
    para('Find what you want below, go to that blog, copy the part you like into your own Empty form, and change the words. To see this whole file as a magazine, drag it onto Make magazine.')
    t = d.add_table(rows=0, cols=2); t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER; t.autofit = False
    for i, (a, b) in enumerate([('I want to', 'Look at'), ('Write a normal blog with one picture', 'Blog 1'), ('Use a heading, a link, italics or bullet points', 'Blog 1'), ('Show steps to follow', 'Blog 2'), ('Show code', 'Blog 2'), ('Print an interview', 'Blog 3'), ('Open with huge words instead of a picture', 'Blog 3'), ('Show several photos', 'Blog 4'), ('Show a big number or a chart', 'Blog 5'), ('Write something long, over four pages', 'Blog 6'), ('Print a large quote, or a small note at the end', 'Blog 6'), ('Make the cover (editor only)', 'Last pages')]):
        cells = t.add_row().cells
        for c, text, w in zip(cells, (a, b), (11.4, 5)):
            c.width = Cm(w); shade(c, '17131D' if i == 0 else 'FFFFFF' if i % 2 else 'F1ECE4'); write(c.paragraphs[0], text, RGBColor(0xFF, 0x99, 0) if i == 0 else None, i == 0, 11); c.paragraphs[0].paragraph_format.space_before = Pt(3); c.paragraphs[0].paragraph_format.space_after = Pt(3)

    explain(d, 'a normal blog', ['Type the title in the Heading 1 style.', 'Fill in the BLOG box. Name, topic and summary are needed. The rest is optional.', 'Write under the box. That is all. Most blogs need nothing else.'], 'blog-1')
    heading(d, 'A plain blog, start to finish', new_page=False)
    box(d, 'BLOG', filled(BLOG, {'Your name': 'Meera N.', 'Topic': 'Campus', 'One-line summary': 'Most blogs look like this one: a title, a picture and about 300 words.', 'Picture': art('stairs'), 'What the picture shows': 'An orange staircase with a white paper plane flying off the top step.', 'Who took or made it': own, 'Picture caption': 'This line is the picture caption.', 'Tags': 'writing, getting started'}))
    para('You are reading the simplest kind of blog. It has a title, a short box of details and some paragraphs. If you can write a message to a friend, you can write one of these.')
    para('Start with the thing you want to say. Skip the part where you explain that you are about to say it. Your summary has already done that job, and it is printed right under the title.')
    para('Keep paragraphs short. Two to four sentences is comfortable on a phone, and a phone is where many people will read this. Press Enter once to begin a new one.')
    d.add_heading('Add a heading when the subject changes', 2)
    hint('The line above uses the Heading 2 style. Pick it from the Styles menu.')
    p = para('Headings help people find their place. You can also make a word lean with '); p.add_run('italics').italic = True; write(p, ', or turn some words into a link, like this one to the '); link(p, 'AWS documentation', 'https://docs.aws.amazon.com/'); write(p, '. Do both the way you normally would in Word or Google Docs. Short bits of code such as `npm start` go between two backticks.')
    para('Every blog has one topic, which readers use to find more like it:')
    hint('These use the ordinary bullet button.')
    many('List Bullet', 'Build is for things you made.', 'Cloud is for AWS and how it works.', 'Campus is for events and life here.', 'People is for interviews and stories about someone.', 'Opinion is for arguments, ideally friendly ones.')
    para('Then read it aloud once. If you run out of breath, cut the sentence in half. If you get bored, the reader left a paragraph ago.')
    para('That is the whole job. The magazine shows the opening of your blog, and the Read more button leads to all of it on its own page. The reading time, the page number and the layout are worked out for you.')

    explain(d, 'steps and code', ['Use the numbered list button for three or more steps. They become a tutorial page.', 'For code, copy the black CODE box below. Paste it into your blog and type over the example.', 'The magazine page fits 7 steps, or 4 steps and up to 9 lines of code. The full blog online shows everything.'], 'blog-2')
    heading(d, 'Make a tutorial in four steps', new_page=False)
    box(d, 'BLOG', filled(BLOG, {'Your name': 'Kabir S.', 'Topic': 'Build', 'One-line summary': 'A numbered list and a code box turn a blog into something people can follow.', 'Picture': art('sheet'), 'What the picture shows': 'A sheet of white paper sliding through a slot in a green wall.', 'Who took or made it': own, 'Tags': 'tutorial, python'}))
    para('Tutorials get their own kind of page. You do not have to ask for it. As soon as a blog has a numbered list with three or more steps, the steps are printed large, with the code beneath them.')
    many('List Number', 'Click the numbered list button.', 'Write one short step on each line.', 'Paste a CODE box under the steps.', 'Try your own steps before you send them.')
    box(d, 'CODE', [('Language', 'python'), ('Code', 'team = ["Asha", "Ravi", "Tara"]\n\nfor name in team:\n    print("Hello", name)'), ('Caption (optional)', 'Prints a hello for each person.')])
    para('Keep each step under fifteen words and start it with a verb. Put the explaining in normal paragraphs, like this one, so that a person who is halfway through can find their place again.')
    para('Paste code straight from your editor. Spaces at the start of a line are kept, and curly quotes are turned back into straight ones. Online, the code gets a copy button. Never paste passwords or access keys, not even old ones.')

    explain(d, 'an interview', ['Start each question with Q: and the answer, in the next paragraph, with A:', 'Two or more pairs become an interview page.', 'This blog also uses “Big opening words” in its box. They are printed huge on the left page, in place of a picture.'], 'blog-3')
    heading(d, 'An interview with the empty form', new_page=False)
    box(d, 'BLOG', filled(BLOG, {'Your name': 'Rohan D.', 'Topic': 'People', 'One-line summary': 'We sat down with the document everyone is supposed to fill in.', 'Big opening words': 'Ask me anything.'}))
    para('It arrived early, with nothing on it. We asked the questions that new writers ask us.')
    ask('What do you need from people?', 'A title, a name, a topic, one sentence and some writing. I am mostly empty space.')
    ask('What if they leave a grey line alone?', 'Then I treat it as blank. Nobody will ever see it in print.')
    ask('And if they forget their name?', 'The magazine is not made until they add it. It says which file and which line.')
    ask('Can people write in Google Docs?', 'Yes. Upload me, write, then choose File, Download, Microsoft Word.')
    ask('Any advice for interviewers?', 'Get permission to print. Put the best first: the magazine fits a few, the website all.')

    explain(d, 'a photo gallery', ['Copy the black PICTURE box once for each photo.', 'Three or more make a gallery page, using the first three. All of them appear in the full blog online.', 'Every photo needs what it shows and who took it. The caption is optional.', 'With only one or two, they simply appear between your paragraphs.'], 'blog-4')
    heading(d, 'Three pictures make a gallery', new_page=False)
    box(d, 'BLOG', filled(BLOG, {'Your name': 'Tara V.', 'Topic': 'Campus', 'One-line summary': 'For events, trips and anything that is easier to show than to describe.', 'Tags': 'photos, events'}))
    para('Some stories are mostly photographs. An event is a good example. Pick the three that show different things: the whole room, one person, and one small detail that nobody else noticed.')
    for name, shows, caption in [('cloud', 'A white cloud floating above an empty lavender plinth.', 'First: the wide view.'), ('chairs', 'Two empty chairs facing each other under a spotlight.', 'Second: the people, once they arrive.'), ('dots', 'Rows of black balls with a single orange one.', 'Third: the detail.')]:
        box(d, 'PICTURE', [('Picture', art(name)), ('What the picture shows', shows), ('Who took or made it', own), ('Caption (optional)', caption)])
    para('Insert the original photo, not a screenshot of it or a copy that came through a chat app. Those are often small and turn out soft. The magazine resizes everything itself, and it removes hidden details such as where a photo was taken.')
    para('Before you use a picture with people in it, ask them. If somebody says no, choose another one. There is always another one.')

    explain(d, 'a big number and a chart', ['Copy the black BIG NUMBER box. Use one per blog.', 'For the chart, write one bar per line, like this: Blogs = 12. Six bars is the most.', 'Only want the number? Leave the chart rows out.', 'This page appears in the magazine only, so say the important figures in your writing too.'], 'blog-5')
    heading(d, 'One number, one chart', new_page=False)
    box(d, 'BLOG', filled(BLOG, {'Your name': 'Tara V.', 'Topic': 'Cloud', 'One-line summary': 'Give your best figure a page of its own.', 'Picture': art('three'), 'What the picture shows': 'Three plinths holding a server rack, a shipping container and a cloud.', 'Who took or made it': own, 'Picture caption': 'Three things to compare is plenty.', 'Tags': 'data, charts'}))
    para('If your blog has one figure that makes people say “really?”, do not bury it in the fourth paragraph. Put it in a BIG NUMBER box. It gets half a page, and a chart if you want one.')
    box(d, 'BIG NUMBER', [('Number', '16'), ('Unit (optional)', 'pages'), ('Meaning', 'in a magazine made from six normal blogs'), ('Chart title (optional)', 'Where the pages go'), ('Chart unit (optional)', ''), ('Chart bars (optional)', 'Blogs = 12\nCovers = 2\nContents = 1\nHello = 1'), ('Source (optional)', 'Counted by the magazine maker')])
    para('Here the number is 16. That is how many pages you get from six normal blogs: twelve for the blogs, two for the front and back covers, one for the contents and one for the hello.')
    para('Keep the number to five characters and put the word for it, such as pages or minutes, under Unit. Keep the names of the bars under ten letters. Always say where the figures came from. If you made them up to explain something, say that instead.')

    explain(d, 'a long blog with quotes', ['About 400 words or more, with a Heading 2 and two quotes, a blog gets four pages instead of two.', 'For a large quote, start a line with Quote: and keep it under 150 letters. Add a dash and a name if somebody said it.', 'For a small remark at the end, start a line with Note:', 'This one has no picture in its box, so the first quote fills the opening page.'], 'blog-6')
    heading(d, 'The long one, with everything in it', new_page=False)
    box(d, 'BLOG', filled(BLOG, {'Your name': 'Meera N.', 'Topic': 'Opinion', 'One-line summary': 'When 300 words are not enough, and how to keep people reading anyway.', 'Tags': 'writing, quotes'}))
    para('Most blogs should be short. A few deserve the room. If you have an argument to make, a story with a middle, or something you had to learn slowly, go ahead and write the long version. You will get four pages in the magazine to do it.')
    para('Length has a price, though. Every paragraph is a chance for the reader to leave. So a long blog needs handholds: headings, a quote or two, perhaps a picture. They let a person skim first and decide to stay.')
    label('Quote: ', 'A long blog needs handholds. — Meera N.')
    hint('That line starts with Quote: so it is printed large. The name after the dash appears in the full blog.')
    para('Choose a quote that makes sense by itself. It will be read by people who have not read anything else yet. The best ones are usually sitting in the middle of a paragraph, looking modest.')
    d.add_heading('Give each part one job', 2)
    para('Split the blog into parts, and give every part a heading that says something. A heading like “Background” tells me nothing. “Why the first version failed” makes me want to know. In a long blog, the first heading also becomes the title of the second pair of pages, so make it a good one.')
    para('Inside a part, keep to one idea. When you notice yourself writing “another thing is”, that is usually where the next heading goes.')
    para('The same goes for examples. One good one, told properly, does more than four in a row. Pick the example you would use if you were explaining this to somebody at dinner, and give it enough room to be interesting. Then stop. The reader has understood, and you can move on to the part they have not thought about yet.')
    box(d, 'PICTURE', [('Picture', art('after-hours')), ('What the picture shows', 'A violet hostel block at night with four windows lit orange.'), ('Who took or made it', own), ('Caption (optional)', 'One picture in the middle gives the eyes a rest.')])
    hint('One PICTURE box inside the writing. In a long blog, it is also used on the second pair of pages.')
    d.add_heading('Then cut it', 2)
    para('Leave the finished blog alone for a day. When you come back, you will see which parts you wrote for the reader and which you wrote to warm up. Remove the second kind. It is often the whole first paragraph.')
    many('List Bullet', 'Cut anything you say twice.', 'Cut words such as very, really and basically.', 'Cut the apology at the start.')
    label('Quote: ', 'Leave it alone for a day, then remove the part you wrote to warm up.')
    para('Ask one person to read it before you send it in. Do not ask whether it is good, because they will say yes. Ask them where they got bored. Then fix that part, thank them, and print their name if they wrote half of it.')
    para('If it is still long after all that, it was meant to be. Send it.')
    label('Note: ', 'This small line at the end is a note. Use it for thanks, a correction or where to read more.')

    explain(d, 'made by the editor', ['Only the editor does this, once a month, in any one of the files.', 'Pick a tall picture. The top needs a calm area, because the word Journal is printed there.', 'The issue number, page numbers and colours are automatic.'], 'cover')
    heading(d, 'For the editor only', new_page=False)
    box(d, 'COVER', filled(COVER, {'Title': 'How It Works', 'Month': 'January 2027', 'About this issue': 'A magazine about making this magazine. Each blog shows one thing you can do, by doing it.', 'Cover picture': art('ice'), 'What the picture shows': 'A glowing orange cube frozen inside a block of clear ice.', 'Who took or made it': own, 'Cover lines': 'Write your first blog\nTurn photos into a gallery\nInterview a form', 'Hello from the editors': 'Welcome. This whole issue was made from one Word file, and every page in it can be copied.\nTurn the pages and stop when you see something you like. Then open the sample file, find the same blog, and look at how it was typed.\nThe names on these blogs are examples. The next ones can be yours.', 'Back cover words': 'Now write yours.'}))
    d.save(OUT / 'Sample.docx')

OUT.mkdir(parents=True, exist_ok=True); empty(); sample()
