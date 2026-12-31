import cCover from "../../assets/shop/claude-cover-page.jpg";
import cWhy from "../../assets/shop/claude-why-i-left.jpg";
import cBrain from "../../assets/shop/claude-two-brain.jpg";
import cBefore from "../../assets/shop/claude-before-you-start.jpg";
import cSwitch from "../../assets/shop/claude-making-the-switch.jpg";
import cFigma from "../../assets/shop/claude-figma-workflow.jpg";
import cTubelab from "../../assets/shop/claude-building-tubelab.jpg";
import cCta from "../../assets/shop/claude-tubelab-cta.jpg";
import { BookHero, BuyBox, Chapters, Closing, PageStrip, Quote, Shell, TwoCards } from "../shop/shared";

export function FigmaToClaudePage() {
  return (
    <Shell>
      <BookHero
        slug="figma-to-claude"
        eyebrow="PDF ebook · How to switch from Figma Make to Claude Code"
        title={<><span className="bpr-violet">Claude</span> <span className="bpr-pink">&amp; Me</span></>}
        tagline="Now you're a designer who ships."
        copy="A practical guide to switching from Figma Make and still staying a designer. I didn't learn to code. I learned to direct the thing that writes the code."
        cta="Get the guide"
        pages={[
          { src: cWhy, alt: "Why I Left Figma Make page" },
          { src: cBrain, alt: "The Two-Brain Workflow page" },
          { src: cCover, alt: "Claude & Me cover" },
          { src: cBefore, alt: "Before You Start page" },
          { src: cSwitch, alt: "Making the Switch page" },
        ]}
      />

      <div className="gs-tour">
        <BuyBox
          slug="figma-to-claude"
          label="Guide · PDF"
          stats={[["Pages", "52"], ["Chapters", "9"], ["FAQ answers", "17"], ["Cheat sheets", "2"]]}
          checks={["Figma Make migration guide", "Setup and tool checklist", "GitHub and Vercel quick start"]}
          cta="Get the guide"
        />
        <div className="gs-tour-main">
          <section>
            <h2 className="bpr-display gs-h2">Figma Make is a great place to start. <span className="bpr-pink">Then iteration gets expensive.</span></h2>
            <p className="gs-lede">
              As apps become more complex, iterations get slower, costs increase, and a growing project gets
              harder to maintain. <em>Claude &amp; Me</em> documents the move I made from Figma Make to Claude
              Code, showing how designers can go from prototype to production without becoming traditional
              developers.
            </p>
          </section>

          <section className="gs-ruled gs-split">
            <div>
              <h2 className="bpr-display gs-h2">Design it in Figma. <span className="bpr-pink">Let Code build it.</span></h2>
              <p className="gs-lede">
                Leaving Figma Make doesn't mean leaving Figma. Connect it to Claude Code once, paste a frame
                link, and your design becomes working code.
              </p>
            </div>
            <img src={cFigma} alt="The Figma to Claude Code workflow diagram" className="gs-page" />
          </section>

          <section className="gs-ruled">
            <p className="bpr-mono gs-kicker">The two-brain workflow</p>
            <h2 className="bpr-display gs-h2">Two brains, two jobs, one designer steering.</h2>
            <TwoCards
              cards={[
                { title: "Claude.ai, the strategist", copy: "When a change is too complex to put into technical words, describe it in plain English and it writes the prompt for you.", steps: ["Plans, writes prompts", "Chat in the browser", "Translates your intent"] },
                { title: "Claude Code, the builder", copy: "It writes the code and changes your app. It reads your files and shows you its plan before it acts.", steps: ["Writes and edits code", "Reads all your files", "Executes with precision"] },
              ]}
            />
          </section>
        </div>
      </div>

      <Chapters
        title="Nine chapters. No developer required."
        cols={3}
        items={[
          { title: "You Don't Have to Become a Developer", page: 3, note: "The AI writes the code. You bring the taste, the judgment and the knowing-what-you-actually-want." },
          { title: "Why I Left Figma Make", page: 6, note: "Credits that ran out mid-edit, rebuilds that bloated the app, and the moment it was time to graduate." },
          { title: "The Two-Brain Workflow", page: 9, note: "Claude.ai is the strategist. Claude Code is the builder." },
          { title: "The AI With a Plan", page: 13, note: "Plan mode, and catching a confident wrong guess before it becomes code." },
          { title: "Before You Start", page: 17, note: "The short list: a Claude plan, GitHub, Vercel, and Supabase only if you need it." },
          { title: "Making the Switch", page: 20, note: "Get your code out of Figma Make, run it on your own machine, and put it live." },
          { title: "The Daily Loop", page: 27, note: "Make a change, preview it, push it live, with a way back at every step." },
          { title: "Connecting with Figma", page: 32, note: "Design a frame, paste its link, and let Code read the real thing and build it." },
          { title: "Building TubeLab", page: 37, note: "The real app behind the book: an API, a database and an overnight job." },
        ]}
      />
      <Quote source="From chapter 03">Claude.ai plans. Claude Code builds. You decide.</Quote>
      <PageStrip
        title="Built on one real app: TubeLab"
        copy="Everything in the guide comes from building a YouTube analytics dashboard, as a designer."
        cols={4}
        pages={[
          { src: cTubelab, label: "Building TubeLab" },
          { src: cSwitch, label: "Get your code out" },
          { src: cBefore, label: "What you'll need" },
          { src: cCta, label: "A designer who shipped" },
        ]}
      />
      <Closing slug="figma-to-claude" cta="Get the guide">No credits draining mid-edit. <span className="bpr-pink">Just you, still designing.</span></Closing>
    </Shell>
  );
}
