import React, { useEffect, useRef, useState } from "react";
import { Sparkles, ArrowUp, ArrowRight, ArrowUpRight, ScanLine } from "lucide-react";
import { VoiceButton } from "./voice";
import "./assistant.css";

export function Assistant({
  answer,
  plan,
  thinking,
  ai,
  department = "All",
  setDepartment,
  ask,
  reset,
  view,
  fit,
}) {
  const [draft, setDraft] = useState("");
  const [voiceNote, setVoiceNote] = useState("");
  const log = useRef(null);
  useEffect(() => {
    log.current.scrollTop = log.current.scrollHeight;
  }, [answer, thinking]);
  const history = answer?.history || [];
  const external = answer?.external || [];
  const searchLinks = answer?.searchLinks || [];
  const searchBudget = answer?.searchBudget;
  const ideas = answer?.suggestions?.length
    ? answer.suggestions
    : history.length
      ? ["Show results now", "Under $100", "Use my closet"]
      : department === "Men's"
        ? ["Birthday dinner", "Work interview", "Smart-casual jacket under $150"]
        : department === "Women's"
          ? ["Birthday dinner", "Work interview", "Midi dress under $100"]
          : ["Birthday dinner", "Work interview", "Weekend travel"];

  function send(message) {
    if (thinking || !message.trim()) return;
    ask(message.trim());
    setDraft("");
  }
  return (
    <section className="styleChat">
      <div className="between">
        <div>
          <small>
            <Sparkles /> {ai ? "Gemini enabled" : "Local wardrobe suggestions"}
          </small>
          <h2>Style assistant</h2>
        </div>
        <div className="actions deptPills" role="group" aria-label="Department">
          {[
            ["All", "All"],
            ["Men's", "Male"],
            ["Women's", "Female"],
          ].map(([val, label]) => (
            <button
              key={val}
              type="button"
              className={"pill " + (department === val ? "on" : "")}
              aria-pressed={department === val}
              onClick={() => setDepartment?.(val)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div ref={log} role="log" aria-label="Styling messages">
        <p>
          What are you dressing for? Tell me your occasion, or share a budget
          and clothing type to search live brands.
        </p>
        {history.map(({ prompt, reply, source }, i) => (
          <React.Fragment key={i}>
            <p className="mine">{prompt}</p>
            <p>
              {reply}
              <span>{source}</span>
            </p>
          </React.Fragment>
        ))}
        {thinking ? (
          <p role="status">Checking wardrobe &amp; live brands…</p>
        ) : external.length > 0 || searchLinks.length > 0 ? (
          <>
            {external.length > 0 && (
              <div className="chatBrands">
                {external.map((x) => (
                  <figure key={x.id} className="chatCard">
                    <img src={x.src} alt={x.name} />
                    <figcaption>
                      <small>{x.brand}</small>
                      <strong>{x.name}</strong>
                      <span>${x.price}</span>
                    </figcaption>
                    <div className="chatCardActions">
                      <button
                        type="button"
                        className="pill"
                        onClick={() => fit(x)}
                      >
                        <ScanLine />
                        Try on
                      </button>
                      <a
                        className="pill"
                        href={x.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Shop
                        <ArrowUpRight />
                      </a>
                    </div>
                  </figure>
                ))}
              </div>
            )}
            {searchLinks.length > 0 && (
              <div className="chatRetailers">
                <small>
                  Search more retailers
                  {searchBudget ? ` (under $${searchBudget})` : ""}
                </small>
                <div className="actions">
                  {searchLinks.map((link) => (
                    <a
                      key={link.brand}
                      className="pill"
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Search {link.brand}
                      <ArrowUpRight />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          !answer?.needInfo &&
          plan && (
            <>
              <div className="chatPieces">
                {plan.options[0]?.map((x) => (
                  <figure key={x.id}>
                    <img src={x.src} alt="" />
                    <figcaption>{x.name}</figcaption>
                  </figure>
                ))}
              </div>
              <button className="pill" onClick={view}>
                See styling options <ArrowRight />
              </button>
            </>
          )
        )}
      </div>
      <div className="chatIdeas">
        {ideas.map((q) => (
          <button key={q} disabled={thinking} onClick={() => send(q)}>
            {q}
          </button>
        ))}
        {answer?.needInfo && (
          <button disabled={thinking} onClick={() => send("Show results now")}>
            Show results now
          </button>
        )}
        {history.length > 0 && (
          <button
            disabled={thinking}
            onClick={() => {
              reset();
              setDraft("");
            }}
          >
            Start over
          </button>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <input
          autoFocus
          aria-label="Message the style assistant"
          maxLength={300}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            answer?.needInfo
              ? "e.g. Dress under $100…"
              : history.length
                ? "Refine budget, brand, or style…"
                : "Ask about an outfit or tap the mic…"
          }
        />
        <VoiceButton
          disabled={thinking}
          onText={setDraft}
          onFinal={(spoken) => send(spoken)}
          onError={setVoiceNote}
        />
        <button
          className="primary"
          disabled={thinking || !draft.trim()}
          aria-label="Send message"
        >
          <ArrowUp />
        </button>
      </form>
      {voiceNote && <p role="alert">{voiceNote}</p>}
      {ai && (
        <p>
          Messages, style preferences and garment details are shared with
          Gemini.
        </p>
      )}
    </section>
  );
}
