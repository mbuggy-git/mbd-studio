import lighthouse1 from "../../assets/ai-workflows/lighthouse-1.jpg";
import lighthouse2 from "../../assets/ai-workflows/lighthouse-2.jpg";
import lighthouse3 from "../../assets/ai-workflows/lighthouse-3.jpg";
import hCover from "../../assets/shop/handbook-cover.jpg";
import hToc from "../../assets/shop/handbook-toc.jpg";
import hTools from "../../assets/shop/handbook-tool-guide.jpg";
import hPrompting from "../../assets/shop/handbook-prompting-sheet.jpg";
import hEditing from "../../assets/shop/handbook-editing-sheet.jpg";
import hVisual from "../../assets/shop/handbook-visual-direction-sheet.jpg";
import hModels from "../../assets/shop/handbook-model-guide-sheet.jpg";
import hReference from "../../assets/shop/handbook-reference-sheet.jpg";
import { BookHero, BuyBox, Chapters, Closing, PageStrip, Quote, Shell, TwoCards } from "../shop/shared";

export function AiWorkflowsPage() {
  return (
    <Shell>
      <BookHero
        slug="ai-workflows"
        eyebrow="PDF ebook · A creative handbook for designers"
        title={<><span className="bpr-violet">New AI</span> <span className="bpr-pink">Workflows</span></>}
        tagline="You're still the designer."
        copy="Learn why AI results feel random — and how to direct them like an art director, choose the right model, and edit your way to polished, believable images."
        cta="Get the handbook"
        pages={[
          { src: hToc, alt: "Table of contents page" },
          { src: hTools, alt: "AI Tool Guide cheat sheet" },
          { src: hCover, alt: "New AI Workflows cover, Second Edition" },
          { src: hPrompting, alt: "Prompting cheat sheet" },
          { src: hEditing, alt: "Editing cheat sheet" },
        ]}
      />

      <div className="gs-tour">
        <BuyBox
          slug="ai-workflows"
          label="Second Edition · PDF"
          stats={[["Pages", "65"], ["Chapters", "8"], ["AI models compared", "9"], ["Printable cheat sheets", "6"]]}
          checks={["Model and tool guides", "Example prompts you can adapt", "Links to step-by-step videos"]}
          cta="Get the handbook"
        />
        <div className="gs-tour-main">
          <section>
            <h2 className="bpr-display gs-h2">Get more <span className="bpr-pink">creative control</span> over your AI workflows.</h2>
            <p className="gs-lede">
              The difference between average and strong results isn't a magical prompt. It's understanding
              how models interpret direction, how different tools behave, and how to guide the result
              intentionally. Not by treating AI like code. By treating it like a creative process.
            </p>
          </section>

          <section className="gs-ruled">
            <h2 className="bpr-display gs-h2">Perfect prompts <span className="bpr-pink">don't exist.</span></h2>
            <div className="gs-proof">
              <div className="gs-proof-bar">
                <p className="bpr-mono">Same prompt · Three lighthouses</p>
              </div>
              <div className="gs-proof-body">
                <p className="gs-proof-prompt">“A winding coastal road leading to a lighthouse at sunset”</p>
                <div className="gs-proof-imgs">
                  <div><img src={lighthouse1} alt="Striped lighthouse beside a winding road at sunset" style={{ width: "267.5%", left: "-24.6%", top: "-41.6%" }} /></div>
                  <div><img src={lighthouse2} alt="Aerial view of a coastal road winding to a lighthouse at sunset" style={{ width: "260.9%", left: "-138.8%", top: "-143%" }} /></div>
                  <div><img src={lighthouse3} alt="White lighthouse above a curving seaside road at sunset" style={{ width: "275.3%", left: "-20.9%", top: "-238.8%" }} /></div>
                </div>
                <p className="gs-proof-note">AI tools are interpretive. They're not exact. That means creativity still matters.</p>
              </div>
            </div>
          </section>

          <section className="gs-ruled">
            <p className="bpr-mono gs-kicker">Two ways to prompt</p>
            <h2 className="bpr-display gs-h2">Know which kind of prompting you're doing.</h2>
            <TwoCards
              cards={[
                { title: "Controlled", copy: "You already know the framing, lighting and mood. Reduce variation and guide the AI toward a predictable outcome.", steps: ["Specific direction", "Generate", "Refine or edit", "Generate"], arrows: true },
                { title: "Open", copy: "You're still exploring. Give the AI a broader idea and room to interpret it. The goal is discovery.", steps: ["Broad idea", "Generate", "Discover a direction", "Generate"], arrows: true },
              ]}
            />
          </section>
        </div>
      </div>

      <Chapters
        title="Eight chapters. Zero magic prompts."
        cols={4}
        items={[
          { title: "Introduction — You're Still the Designer", page: 3, note: "Why prompting is art direction, not technical writing." },
          { title: "Why AI Results Feel Random", page: 7, note: "Noise, interpretation, and reading results as feedback." },
          { title: "Practical Prompting with AI Models", page: 13, note: "Controlled vs. open prompting, starting with the main idea." },
          { title: "Choosing the Right AI Tool & Model", page: 24, note: "Firefly, GPT Image, Nano Banana, HUMAIN — what each does best." },
          { title: "Editing Images with AI Tools", page: 37, note: "Keep what works, fix what doesn't, skip the endless re-rolls." },
          { title: "Practical Examples and Workflows", page: 53, note: "Example prompts, plus Firefly Boards as a visual project library." },
          { title: "Cheat Sheets", page: 56, note: "Printable references to keep beside your desk." },
          { title: "YouTube Videos", page: 63, note: "Step-by-step tutorials that go deeper." },
        ]}
      />
      <Quote source="From chapter 03">Prompt like you're art directing a photoshoot.</Quote>
      <PageStrip
        title="Six cheat sheets. Keep 'em handy."
        copy="Printable, at-a-glance references, so you can stop guessing what to type next."
        cols={6}
        pages={[
          { src: hVisual, label: "Visual direction" },
          { src: hPrompting, label: "Prompting" },
          { src: hModels, label: "AI model guide" },
          { src: hTools, label: "AI tool guide" },
          { src: hEditing, label: "Editing" },
          { src: hReference, label: "Reference image" },
        ]}
      />
      <Closing slug="ai-workflows" cta="Get the handbook">Design faster. <span className="bpr-pink">Design smarter.</span></Closing>
    </Shell>
  );
}
