import { useState } from "react";
import { sampleContent, type ContentDefinition } from "@idle/engine";
import ContentEditor from "./components/ContentEditor.js";
import Playtester from "./components/Playtester.js";

type Tab = "editor" | "playtester";

export default function App() {
  const [content, setContent] = useState<ContentDefinition>(sampleContent);
  const [tab, setTab] = useState<Tab>("editor");

  return (
    <>
      <h1>Balance Companion</h1>
      <div className="subtitle">Edits the same content JSON the game and bot both run against.</div>
      <nav className="tabs">
        <button className={tab === "editor" ? "active" : ""} onClick={() => setTab("editor")}>
          Content Editor
        </button>
        <button className={tab === "playtester" ? "active" : ""} onClick={() => setTab("playtester")}>
          Playtester
        </button>
      </nav>
      {tab === "editor" ? (
        <ContentEditor content={content} onChange={setContent} />
      ) : (
        <Playtester content={content} />
      )}
    </>
  );
}
