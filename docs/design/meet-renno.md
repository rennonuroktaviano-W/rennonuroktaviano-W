# Meet Renno: design document

Status: **prototype, waiting for review**. No production code has been started, and the live README is unchanged.
The prototype is [`meet-renno-prototype.html`](meet-renno-prototype.html). It is one file that opens in any browser.

## 1. What this is

A personal introduction. It answers "who is Renno?" before "what has Renno built?".

| Question | Answer |
| :-- | :-- |
| Problem | A portfolio lists work. It rarely tells you who you would be talking to. |
| Idea | The rooftop from the README cover becomes a place. Visitors tap what they see, and Renno answers. |
| Audience | People meeting Renno for the first time: a possible collaborator, a recruiter in a hurry, a classmate or friend |
| Value | A visitor can leave after 10 seconds knowing who Renno is, or stay and have a longer conversation |
| What sets it apart | The visitor asks. There is no skills chart, project grid, or sales pitch. |
| Relation to KODECITY | KODECITY stays the place for case studies. This site mentions it once, in one answer. |

**Success looks like this:** a visitor can say in one sentence who Renno is, and some of them write back.

## 2. Roles and permissions

| Can they… | Visitor | Renno |
| :-- | :-: | :-: |
| Explore the rooftop, read and search answers | Yes | Yes |
| Write a letter | Yes | Yes |
| See unanswered questions | No | Yes |
| See unapproved drafts | Prototype only | Yes |
| Add, edit, approve, or delete answers | No | Yes |

The prototype switches roles with the bar at the bottom. That bar is not part of the product.

## 3. Sitemap

```mermaid
flowchart LR
  R[Rooftop] --> Q[Questions]
  R --> H[Say hello]
  Q -->|nothing found| H
  R -.->|Renno only| D[Renno's desk]
  D --> E[Edit an answer]
  X[Unknown address] --> R
```

| Page | Its one job |
| :-- | :-- |
| Rooftop | Make a first impression, in 10 seconds or 1 minute |
| Questions | Hold the longer conversation, with search and three topics |
| Say hello | Turn the introduction around: "Now you" |
| Renno's desk | Keep the answers true |
| Wrong staircase | Bring lost visitors back to the roof |

## 4. Workflows

**In a hurry.** Rooftop → read the 10-second introduction → leave, or choose 1 minute.

**Curious.** Rooftop → tap the lamp, laptop, coffee, cat, windows, water tower, or Renno → the question and answer appear on the brick wall → Questions for the rest.

**Asking something new.** Search finds nothing → "Ask me this" → the letter opens with their question already in it.

**Writing.** Name, reason, message → the letter takes shape beside the form → checks run → open in email, or copy.

**Renno updating an answer.** Desk → "Needs your answer" → write → approve → visitors can see it.

```mermaid
stateDiagram-v2
  [*] --> NeedsAnswer: question added
  NeedsAnswer --> Draft: answer written
  Draft --> Approved: Renno approves
  Approved --> Draft: approval removed
  Draft --> NeedsAnswer: answer emptied
```

## 5. Information

- **Question:** `id`, `topic`, `question`, `answer`, `status`
- **Topic:** Me, How I think, Things I make
- **Rooftop object:** `label`, `position`, and the `id` of the question it opens. An object never holds its own copy of an answer.
- **Letter:** `name`, `reason`, `message`. It lives in the visitor's browser until they send it.

## 6. States and edge cases

| Situation | What happens |
| :-- | :-- |
| Object with no answer | "I haven't answered that one yet." The cat has its own line. |
| Search with no match | Offers to turn the search into a letter |
| Missing name or a very short message | The message appears beside the field, and focus moves there |
| Letter finished | Says plainly that it has not been sent yet |
| Email app does not open | The address is written out, and the letter can be copied |
| Page reloaded mid-letter | The draft is still there |
| Delete, approve, clear, restore | All can be undone. Delete and restore ask first. |
| Question deleted while an object points to it | The object falls back to the unanswered line |
| Unknown address | The "Wrong staircase" page |
| Browser storage blocked | Everything works, but nothing is remembered |

There is no loading state, because every answer arrives with the page.

## 7. Identity and art direction

**Personality:** warm, unhurried, a little dry. First person, short sentences, no slogans.

**Direction:** a magazine cover you can walk into. It continues the approved README artwork.

| Colour | Hex | Use |
| :-- | :-- | :-- |
| Night | `#142b40` | Buildings, footer, text on white |
| Dusk | `#1f4461` | Sky |
| Brick | `#7d2f23` | The wall where Renno speaks |
| Vermilion | `#c23320` | Main buttons, the sweater |
| Lamp | `#f4c04e` | Lit windows, the selected object, keyboard focus |
| White | `#ffffff` | Reading pages |

| Typeface | Use |
| :-- | :-- |
| Amarante | Titles only |
| Libre Caslon Text | Everything Renno says; italic for the questions |
| Figtree | Controls, labels, and form text |

**Illustration:** flat shapes, one light source, no outlines. **Icons:** none; controls use words. **3D:** not used, because it would fight the flat artwork.
**Themes:** the rooftop is always dusk. Reading pages follow the visitor's light or dark setting.
**Motion:** a few windows flicker and the white lights breathe. Both stop when the visitor prefers reduced motion.

## 8. Design system

- **Spacing:** page gutter 5% (16px minimum), content width 1160px
- **Shape:** 6px corners on controls, 10px on dialogs, square corners on paper
- **Touch targets:** 44px minimum
- **Breakpoints:** 820px (columns stack) and 640px (menu collapses)
- **Components:** button (main, plain), choice group, topic tabs, chip, text field, radio, checkbox, select, question and answer, letter, status label, desk row, dialog, confirmation, undo message, empty state

## 9. Checked in the prototype

- [x] Every rooftop object, by click, and by keyboard on the cat
- [x] Both introductions, search, topics, and the no-match path into a letter
- [x] Form checks, finished letter, saved draft, clear and undo
- [x] Add, edit, approve, delete, undo, and restore on the desk
- [x] No sideways scrolling at 360, 390, and 720px
- [ ] A screen reader
- [ ] Real visitors
- [ ] Safari and Firefox (tested in Chromium only)

## 10. Assumptions

1. The "project" in the brief is Renno's own introduction, not a client product.
2. The site is in English, to match the README.
3. Letters go through the visitor's own email app, so there is no server or inbox.
4. All nine written answers are drafts based on the README. Renno has not approved them yet.
5. "1,147 contributions" was read from the README streak widget on 30 December 2026 and will go out of date.

## 11. Open decisions for Renno

**Only Renno can answer these**

1. Where are you from, and where are you now?
2. How did you start building things?
3. Are you studying, working, or both?
4. What do you do when the laptop is closed?
5. Is that your cat?

**Product choices**

| Decision | Recommendation |
| :-- | :-- |
| Where does it live? | Its own site first. Then bring the same voice to the README, with less portfolio in it. |
| English only, or Indonesian too? | Launch in English, then add Indonesian once the answers are final |
| How does Renno edit answers after launch? | One content file in the repository. A login and database would be too much for about 14 answers. |

## 12. What happens after approval

1. Renno answers the five questions and checks the drafts.
2. Lock the words, then the design.
3. Only then choose the technology and start building.
