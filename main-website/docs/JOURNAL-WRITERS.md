# Making the monthly magazine

There are two Word files in `docs/journal/`:

- `Empty form.docx`: copy it, fill it in. One per blog.
- `Sample.docx`: six blogs that show every feature by using it, with a picture of the page each one becomes.

## If you are writing a blog

1. Copy `Empty form.docx` and type your title at the top.
2. Fill in the small box: your name, topic, a one-line summary and, if you like, a picture.
3. Write under the box. Around 300 words is perfect.
4. Send the file to the editor. Leave the last page, “For the editor only”, as it is.

Google Docs works too: choose File, Download, Microsoft Word when you finish.

### Adding something extra

Open `Sample.docx`, copy the part you like, paste it into your blog and change it to your own. Its purple HOW TO boxes, and any line written entirely in [square brackets], are never printed.

| You want | Use | In the magazine |
| --- | --- | --- |
| More pictures | The PICTURE box, once for each | Three or more make a gallery page |
| Code | The CODE box | Up to 9 lines, beside your numbered steps |
| A figure or chart | The BIG NUMBER box | A page with the number and bars |
| An interview | Lines starting `Q:` and `A:` | Questions and answers |
| Steps to follow | A numbered list, three or more | A tutorial page |
| Huge first words | The “Big opening words” row of the BLOG box | Printed across the left page |
| A large quote | A line starting `Quote:` | Printed large on a coloured page |

Pictures, code, interviews, steps and quotes also appear in the full article on the website. The big number and chart appear only in the magazine.

## If you are the editor

1. Make a folder for the month. Put every blog file in it, and fill in the COVER box on the last page of one of them. Blogs are printed in file-name order, so start names with 1, 2, 3.
2. Drag the folder onto `Make magazine.cmd`. (Drag `Sample.docx` there first if you want to see how it works.)
3. If something is missing, it says which file and what to fix. Otherwise the magazine opens in your browser. Only your computer can see it.
4. Read it through. Check names, facts and picture permissions: the tool can see that a credit exists, not that it is true.
5. Type `yes` to add it to the website files, or press Enter to close. It becomes public only through the usual pull request.

Six blogs of 300 words make 16 pages: the cover, contents, a hello, two pages for each blog, and the back. An issue holds one to ten blogs. To correct one, change the files and do it again; the same issue title replaces the earlier version.

The computer needs Windows, Node and Microsoft Edge.

## Details

- Page design follows fixed rules. No AI is involved and the writing is not changed. Bold and underline are not carried over; italics, links and lists are.
- A blog over 380 words with a Heading 2 and two short quotes gets four pages; with a picture at the top, one quote is enough.
- Separate steps: `npm run journal -- check|preview|add <folder>`.
- Issues that were not made from forms are never replaced.
- `tools/journal/read.mjs` reads the files, `build.mjs` lays out pages, `fit.mjs` looks for text that does not fit. `prepare-journal-template.py` makes both Word files, and `tools/journal/pictures.mjs` takes the page pictures in the sample. Test with `node tests/verify-journal-document.mjs`.
