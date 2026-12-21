// Adds the complete Week 1 of the web development course:
// "Module 1: Introduction to Web Development and HTML".
//
// Usage:
//   pnpm seed:week1                       finds your web development course
//   pnpm seed:week1 my-course-slug        or name the course
//   pnpm seed:week1 my-course-slug --with-questions   also adds 8 final-assessment questions
//   pnpm seed:week1 --dry                 shows what would be added and changes nothing
//
// Safe to run twice: anything with the same title in the course is left alone,
// and nothing existing is changed or deleted. Videos are not included. Upload them on each lesson.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const slugArg = args.find((a) => !a.startsWith("--"));
const dry = flags.has("--dry");

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const MODULE_TITLE = "Module 1: Introduction to Web Development and HTML";

type Res = {
  type: "DOCUMENTATION" | "ARTICLE" | "PLATFORM";
  title: string;
  description: string;
  url: string;
};

const lessons: { title: string; description: string; resources: Res[] }[] = [
  {
    title: "Welcome: how this course works and what you will build",
    description: `By the end of this lesson you will know how the course is organised, what you will build, and how to get help.

What you will build
Over the weeks of this course you will build a real website from scratch. In Week 1 you start with the foundation: a web page written in HTML. Every later week adds to it.

How each week works
1. Watch the lessons in order. Each one is short and ends with a small practice task.
2. Complete the weekly assignment. It checks that you understood the ideas.
3. Build the weekly project and record a short video presenting it. Your mentor reviews it against a rubric and gives written feedback.
4. Join the live classes when they are scheduled. Recordings are posted afterwards.

How to learn well
- Type every example yourself. Do not copy and paste. Typing is how your hands learn the syntax.
- Break things on purpose. Delete a tag, see what happens, then fix it.
- Do a little every day. Forty-five minutes a day beats one long session on the weekend.
- When you are stuck for more than 20 minutes, write down exactly what you expected and what happened, then ask for help.

Practice task
Write down in two or three sentences why you want to learn web development and what you would like your first website to be about. Keep it. You will use it in the Week 1 project.`,
    resources: [
      {
        type: "DOCUMENTATION",
        title: "MDN Learn web development",
        description: "A free, trusted reference you will use throughout the course.",
        url: "https://developer.mozilla.org/en-US/docs/Learn_web_development",
      },
    ],
  },
  {
    title: "How the web works",
    description: `By the end of this lesson you can explain, in simple words, what happens when you open a website.

The basic idea
The web is computers talking to each other. Your device (the client) asks for a page. Another computer (the server) sends it back. Your browser then turns the files it received into the page you see.

What happens when you type an address
1. You enter a web address, for example https://www.example.com/about.html
2. The browser finds the server that hosts that website, using the domain name (www.example.com).
3. The browser sends a request for the page /about.html using HTTP or HTTPS. HTTPS is the secure version, shown with a padlock.
4. The server replies with a response. It contains the HTML file and a status code. 200 means success. 404 means the page was not found.
5. The browser reads the HTML. If the page needs more files (styles, images, scripts) it requests those too.
6. The browser displays the page.

The parts of a web address (URL)
- Protocol: https://
- Domain: www.example.com
- Path: /about.html

The three languages of the front end
- HTML gives the page its structure and content. This is Week 1.
- CSS controls how it looks: colours, fonts, layout.
- JavaScript makes it interactive.

Front end and back end
The front end is what the visitor sees and uses in the browser. The back end runs on the server: it stores data and decides what to send. This course starts with the front end.

Practice task
Open any website. Right-click the page and choose "View page source". You will see raw HTML. Do not worry about understanding it yet. Just find the word "title" and see which text it contains.`,
    resources: [
      {
        type: "ARTICLE",
        title: "MDN: How the web works",
        description: "A clear explanation of clients, servers and requests.",
        url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Web_standards/How_the_web_works",
      },
    ],
  },
  {
    title: "Setting up your workspace",
    description: `By the end of this lesson you have a code editor, a project folder and a way to see your page in the browser.

What you need
- A computer with a modern browser such as Chrome, Edge or Firefox.
- A code editor. We use Visual Studio Code (VS Code). It is free.

Steps
1. Install VS Code from code.visualstudio.com and open it.
2. Create a folder on your computer called my-website. Keep it somewhere easy to find, for example in Documents.
3. In VS Code choose File, then Open Folder, and pick my-website.
4. Create a new file called index.html. The name matters: index.html is the page a browser opens first by default.
5. Install the "Live Server" extension in VS Code (open Extensions on the left, search "Live Server"). Right-click index.html and choose "Open with Live Server". Your page opens in the browser and refreshes every time you save.

Good habits from day one
- Use lowercase file names with no spaces. Use a hyphen instead, for example about-me.html.
- Save often. Live Server only updates when you save.
- Keep everything for one website in one folder.

Your browser's developer tools
Press F12 (or right-click and choose Inspect). The Elements panel shows the HTML the browser is using. You will use this every week to find mistakes.

Practice task
Make the folder and the empty index.html. Open it with Live Server. Type the word Hello in the file, save, and watch it appear in the browser.`,
    resources: [
      {
        type: "PLATFORM",
        title: "Visual Studio Code",
        description: "Download the code editor used in this course.",
        url: "https://code.visualstudio.com/",
      },
    ],
  },
  {
    title: "Your first HTML page",
    description: `By the end of this lesson you can write a complete, valid HTML page from memory.

What HTML is
HTML (HyperText Markup Language) describes the content of a page using tags. Most tags come in pairs: an opening tag, the content, and a closing tag.
Example: <p>This is a paragraph.</p>

Some tags have no closing tag, such as <img> and <br>. Tags can have attributes that give extra information, for example <a href="https://example.com">.

The skeleton every page needs
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>My first page</title>
  </head>
  <body>
    <h1>Hello, world</h1>
    <p>This is my first web page.</p>
  </body>
</html>

What each part does
- <!DOCTYPE html> tells the browser to use modern HTML.
- <html lang="en"> wraps the whole page and states the language.
- <head> holds information about the page that is not shown on it.
- <meta charset="UTF-8"> makes letters and symbols display correctly.
- The viewport meta tag makes the page work properly on phones.
- <title> is the text on the browser tab and in search results.
- <body> holds everything the visitor sees.

Headings and paragraphs
Use <h1> for the main heading (one per page), then <h2>, <h3> and so on for sub-headings. Use <p> for paragraphs. Choose headings for meaning, not for size.

Comments
<!-- This is a comment. Visitors do not see it. -->

Indentation
Indent tags that sit inside other tags by two spaces. It makes mistakes much easier to see.

Practice task
Type the skeleton above without copying it. Change the title and the heading. Add two more paragraphs about yourself. Save and check it in the browser.`,
    resources: [
      {
        type: "DOCUMENTATION",
        title: "MDN: HTML basics",
        description: "Reference for every HTML element used in this lesson.",
        url: "https://developer.mozilla.org/en-US/docs/Web/HTML",
      },
    ],
  },
  {
    title: "Text, links, images and lists",
    description: `By the end of this lesson you can add emphasis, links, images and lists to a page.

Emphasis
- <strong>important text</strong> shows strong importance (usually bold).
- <em>emphasised text</em> shows stress (usually italic).

Links
<a href="https://developer.mozilla.org">MDN</a>
The text between the tags is what the visitor clicks. The href attribute is where it goes.
- An absolute link has the full address: https://example.com/page.html
- A relative link points to a file in your own folder: about.html or pages/contact.html
- To open another page of your own site, use a relative link.

Images
<img src="images/photo.jpg" alt="A student writing code on a laptop">
- src is the path to the image file. Put images in an images folder inside your project.
- alt is a short description of the picture. It is read aloud by screen readers and shown if the image fails to load. Never leave it out. Use alt="" only for purely decorative images.
- Use small files. Large photos slow the page down. Aim for under 300 KB each.

Lists
Unordered list (bullets):
<ul>
  <li>HTML</li>
  <li>CSS</li>
</ul>

Ordered list (numbers):
<ol>
  <li>Open the editor</li>
  <li>Write the page</li>
</ol>

Common mistakes
- Forgetting to close a tag.
- Putting a list item <li> outside a <ul> or <ol>.
- Wrong file path, so the image shows as broken. Check the spelling, the folder and the capital letters.

Practice task
On your page add: a sentence with one strong and one em word; a link to a website you like; an image with a proper alt text; a bulleted list of three hobbies; a numbered list of three goals.`,
    resources: [
      {
        type: "ARTICLE",
        title: "MDN: Creating hyperlinks",
        description: "More on absolute and relative links.",
        url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content/Creating_links",
      },
    ],
  },
  {
    title: "Structuring a page with semantic HTML",
    description: `By the end of this lesson you can organise a page with meaningful structure and check it for errors.

What semantic means
A semantic tag describes what its content is, not just how it looks. Browsers, search engines and screen readers all use this meaning.

The main page-structure tags
- <header>: the top of the page or a section, often with the logo and title.
- <nav>: a block of navigation links.
- <main>: the main content of the page. Use it once per page.
- <section>: a themed group of content, usually with a heading.
- <article>: a self-contained piece, such as a blog post.
- <footer>: the bottom of the page or section, for example contact details and copyright.
- <div>: a generic container. Use it only when no meaningful tag fits.

Example layout
<body>
  <header>
    <h1>Ada's Portfolio</h1>
    <nav>
      <a href="index.html">Home</a>
      <a href="about.html">About</a>
    </nav>
  </header>
  <main>
    <section>
      <h2>About me</h2>
      <p>I am learning web development.</p>
    </section>
  </main>
  <footer>
    <p>Contact: ada@example.com</p>
  </footer>
</body>

Why it matters
A visitor using a screen reader can jump straight to the navigation or the main content. Search engines understand your page better. Your code is easier to read.

Checking your work
1. Go to validator.w3.org, choose "Validate by direct input", paste your HTML and run it. Fix the errors it lists, starting from the first one.
2. Open developer tools (F12) and look at the Elements panel to see how the browser read your page.
3. Check the page on your phone, or use the device toolbar in developer tools.

Practice task
Take the page from the last lesson and wrap it in header, nav, main, section and footer. Validate it until there are no errors.`,
    resources: [
      {
        type: "PLATFORM",
        title: "W3C Markup Validator",
        description: "Paste your HTML to find mistakes.",
        url: "https://validator.w3.org/",
      },
      {
        type: "ARTICLE",
        title: "web.dev Learn HTML",
        description: "Free lessons on semantic structure.",
        url: "https://web.dev/learn/html",
      },
    ],
  },
];

const assignment = {
  title: "Week 1 assignment: Web and HTML basics",
  instructions: `Answer every question in your own words. Short answers are fine: two to four sentences each. Do not copy text from the lessons or the internet. Where a question asks for code, type it into your answer.

1. Explain what happens between typing a web address in the browser and seeing the page. Mention the client, the server, the request and the response.
2. What is the difference between HTML, CSS and JavaScript? Give one thing each of them is used for.
3. Why is the file for the first page of a website usually named index.html?
4. Write the complete HTML skeleton of a page titled "My Page" with a main heading and one paragraph.
5. What is the difference between an absolute link and a relative link? Write one example of each.
6. Why must every image have an alt attribute? Write an <img> tag with a good alt text for a photo of a market stall.
7. Name three semantic tags and say what each one is used for. Why is <header> better than a <div> for the top of a page?
8. Your page shows a broken image icon. List three things you would check to find the cause.

When you finish, check each answer once. A good answer is correct, in your own words and complete.`,
};

const questions: { prompt: string; options: string[]; correctIndex: number }[] = [
  {
    prompt: "What does a web server do when your browser requests a page?",
    options: [
      "It sends back a response containing the page files",
      "It installs the page on your computer",
      "It edits the page for you",
      "It turns the page into an app",
    ],
    correctIndex: 0,
  },
  {
    prompt: "Which language gives a web page its structure and content?",
    options: ["CSS", "HTML", "JavaScript", "SQL"],
    correctIndex: 1,
  },
  {
    prompt: "Which tag holds the text shown on the browser tab?",
    options: ["<head>", "<h1>", "<title>", "<meta>"],
    correctIndex: 2,
  },
  {
    prompt: "What is the purpose of the alt attribute on an image?",
    options: [
      "It sets the image size",
      "It describes the image for screen readers and when it fails to load",
      "It links the image to another page",
      "It makes the image load faster",
    ],
    correctIndex: 1,
  },
  {
    prompt: "Which of these is a relative link?",
    options: [
      "https://example.com/about.html",
      "http://www.example.com",
      "about.html",
      "mailto:ada@example.com",
    ],
    correctIndex: 2,
  },
  {
    prompt: "Which tag should wrap the main content of a page, and be used once?",
    options: ["<main>", "<section>", "<div>", "<article>"],
    correctIndex: 0,
  },
  {
    prompt: "Which markup creates a bulleted list?",
    options: [
      "<ol><li>Item</li></ol>",
      "<ul><li>Item</li></ul>",
      "<list>Item</list>",
      "<li>Item</li>",
    ],
    correctIndex: 1,
  },
  {
    prompt: "What does the status code 404 mean?",
    options: [
      "The request succeeded",
      "The server is too busy",
      "The page was not found",
      "The connection is not secure",
    ],
    correctIndex: 2,
  },
];

const project = {
  weekNumber: 1,
  title: "Build your first web page: About Me",
  description:
    "Create a single-page personal website in HTML. It introduces you, uses correct structure and shows the skills from Week 1. You will keep building on this site in the weeks that follow.",
  objectives: `- Write a complete, valid HTML page.
- Use headings, paragraphs, links, images and lists correctly.
- Structure the page with semantic tags.
- Present your work clearly on video.`,
  instructions: `1. In your my-website folder, open index.html.
2. Build a page called "About Me" with these parts: a header with your name and a nav with at least two links; a main area with a section "About me" (at least two paragraphs), a section "My interests" (a bulleted list of at least three items) and a section "My goals" (a numbered list of at least three items); a footer with a way to contact you.
3. Include at least one image of your own (or a free image you have the right to use) with a proper alt text, and at least two links, one to another website and one to a second page of your own (create about.html or contact.html).
4. Write your own text. Do not copy.
5. Validate every page at validator.w3.org and fix all errors.
6. Check the page on your phone or with the device toolbar in developer tools.
7. Record a video of up to 10 minutes. Show the page in the browser and your code in the editor. Explain what you built, one problem you hit and how you solved it.`,
  deliverables: `- index.html and one more HTML page, linked to each other.
- An images folder with your image.
- A short video presentation.
- A link to the work, or the code pasted in your submission.`,
  submissionRequirements: `Submit a link to your project (for example a GitHub repository or a zip file link) or paste your HTML in the text box, and attach your video. Your page must pass the validator with no errors. Your submission is marked on idea quality, problem understanding, quality of solution, technical implementation, communication and confidence, and creativity and originality.`,
  dueAfterDays: 7,
  required: true,
  requireVideo: true,
};

async function main() {
  const courses = await db.course.findMany({
    select: { id: true, slug: true, title: true, durationWeeks: true },
  });
  let course = slugArg ? courses.find((c) => c.slug === slugArg) : undefined;
  if (!course && !slugArg) {
    const guess = courses.filter((c) => /web/i.test(c.title));
    if (guess.length === 1) course = guess[0];
    else if (courses.length === 1) course = courses[0];
  }
  if (!course) {
    console.error(
      slugArg
        ? `No course with the address (slug) "${slugArg}".`
        : "I could not tell which course to use. Run again with the course slug.",
    );
    console.error("Your courses:");
    for (const c of courses) console.error(`  ${c.slug}   (${c.title})`);
    process.exitCode = 1;
    return;
  }
  console.log(`Course: ${course.title} (${course.slug})${dry ? "  [dry run]" : ""}`);

  // Module: use yours if it already exists.
  let mod = await db.module.findFirst({
    where: {
      courseId: course.id,
      OR: [{ weekNumber: 1 }, { title: { startsWith: "Module 1" } }],
    },
  });
  if (mod) console.log(`Module: using the existing "${mod.title}"`);
  else {
    const last = await db.module.aggregate({
      where: { courseId: course.id },
      _max: { position: true },
    });
    console.log(`Module: adding "${MODULE_TITLE}"`);
    if (!dry)
      mod = await db.module.create({
        data: {
          courseId: course.id,
          title: MODULE_TITLE,
          position: (last._max.position ?? 0) + 1,
          weekNumber: 1,
        },
      });
  }
  if (mod && mod.weekNumber === null && !dry)
    await db.module.update({ where: { id: mod.id }, data: { weekNumber: 1 } });

  // Lessons
  const have = mod
    ? await db.lesson.findMany({
        where: { moduleId: mod.id },
        select: { title: true, position: true },
      })
    : [];
  const titles = new Set(have.map((l) => l.title));
  let position = Math.max(0, ...have.map((l) => l.position));
  for (const l of lessons) {
    if (titles.has(l.title)) {
      console.log(`Lesson: "${l.title}" already there, skipped`);
      continue;
    }
    console.log(`Lesson: adding "${l.title}"`);
    if (dry || !mod) continue;
    position += 1;
    const lesson = await db.lesson.create({
      data: {
        moduleId: mod.id,
        title: l.title,
        description: l.description,
        position,
        required: true,
      },
    });
    await db.resource.createMany({
      data: l.resources.map((r, i) => ({
        lessonId: lesson.id,
        type: r.type,
        title: r.title,
        description: r.description,
        url: r.url,
        position: i + 1,
      })),
    });
  }

  // Assignment
  const a = await db.assignment.findFirst({
    where: { courseId: course.id, title: assignment.title },
  });
  if (a) console.log(`Assignment: "${assignment.title}" already there, skipped`);
  else {
    console.log(`Assignment: adding "${assignment.title}"`);
    if (!dry)
      await db.assignment.create({
        data: { courseId: course.id, ...assignment, required: true },
      });
  }

  // Week 1 project
  const p = await db.project.findFirst({
    where: { courseId: course.id, weekNumber: 1 },
  });
  if (p) console.log(`Project: week 1 already has "${p.title}", skipped`);
  else {
    console.log(`Project: adding "${project.title}"`);
    if (!dry) await db.project.create({ data: { courseId: course.id, ...project } });
  }

  // Final assessment questions (only when asked)
  if (flags.has("--with-questions")) {
    const existing = new Set(
      (
        await db.question.findMany({
          where: { courseId: course.id },
          select: { prompt: true },
        })
      ).map((q) => q.prompt),
    );
    for (const q of questions) {
      if (existing.has(q.prompt)) continue;
      console.log(`Question: adding "${q.prompt}"`);
      if (!dry) await db.question.create({ data: { courseId: course.id, ...q } });
    }
  } else {
    console.log(
      "Questions: not added. Add --with-questions to put 8 Week 1 questions in the final assessment.",
    );
  }
  console.log(dry ? "Dry run finished. Nothing was changed." : "Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
