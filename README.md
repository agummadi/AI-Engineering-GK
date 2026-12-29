# Soundings

Thirty AI engineering topics as short lessons, scenario questions, calculators and hands-on exercises. It installs on a phone and works with no connection.

## Put it online with GitHub Pages

1. Create a new repository on your personal GitHub account. On the free plan it must be public. The files contain no personal data, and your progress never leaves your device.
2. Upload everything in this folder, keeping the `content`, `fonts` and `icons` folders.
3. Open Settings, then Pages. Choose "Deploy from a branch", then `main` and `/ (root)`, and save.
4. After a minute or two, open `https://YOUR-NAME.github.io/REPO-NAME/` on your phone.

## Install it on your phone

1. iPhone: open the address in Safari, tap Share, then Add to Home Screen. Android: open it in Chrome, tap the menu, then Install app or Add to Home screen.
2. While still online, open it from the new icon.
3. Go to Log and wait for "Ready. Everything is stored on this device."
4. Turn on flight mode and open it once to check.

On iPhone, the icon keeps its own progress, separate from Safari. Study from the icon.

Progress is stored on one device. Use Log, then "Save a backup" now and then, and to move to another device.

## Run it on a computer

`python3 -m http.server` in this folder, then open http://localhost:8000. Opening `index.html` directly from the folder won't work, because browsers block loading the lesson files that way.

## Edit the lessons

Edit the text files in `content/`. There is no build step.

    # id | deep, working or skim | order | Title
    why: One line on why it matters
    flags: pre                  (optional: questions come before the lessons)
    ## Section title
    Text, with **bold**, `code`, "* " bullets and "| a | b |" table rows
    ~ chain                     (optional: a calculator from calc.js)
    ? A question about this section
    + The right answer
    - A wrong answer
    - A wrong answer
    - A wrong answer
    = Why the right answer is right
    ! Exercise title | 45 min   (optional, last in the module)
    * A step

Changing a question's wording resets progress on that question. Changing its answers does not. After you publish a change, open the app twice while online: the first time downloads it, the second shows it.

The font is Alegreya Sans, under the SIL Open Font License (`fonts/OFL.txt`).
