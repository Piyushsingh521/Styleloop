import React, { useEffect, useRef, useState } from "react";
import { Sparkles, ArrowUp, ArrowRight } from "lucide-react";
import "./assistant.css";

export function Assistant({ answer, plan, thinking, ai, ask, reset, view }) {
  const [draft, setDraft] = useState("");
  const log = useRef(null);
  useEffect(() => {
    log.current.scrollTop = log.current.scrollHeight;
  }, [answer, thinking]);
  const history = answer?.history || [];
  function send(message) {
    if (thinking || !message.trim()) return;
    ask(message.trim());
    setDraft("");
  }
  return (
    <section className="styleChat">
      <div>
        <small>
          <Sparkles /> {ai ? "Gemini enabled" : "Local wardrobe suggestions"}
        </small>
        <h2>Style assistant</h2>
      </div>
      <div ref={log} role="log" aria-label="Styling messages">
        <p>
          What are you dressing for? I can put together a look from your closet
          or help you decide what to buy.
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
          <p role="status">Checking your wardrobe…</p>
        ) : (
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
        {(history.length
          ? ["Try blue", "Skip the jacket"]
          : ["Style me for an interview", "Dinner party", "Weekend travel"]
        ).map((q) => (
          <button key={q} disabled={thinking} onClick={() => send(q)}>
            {q}
          </button>
        ))}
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
            history.length ? "Refine this look…" : "Ask about an outfit…"
          }
        />
        <button
          className="primary"
          disabled={thinking || !draft.trim()}
          aria-label="Send message"
        >
          <ArrowUp />
        </button>
      </form>
      {ai && (
        <p>
          Messages, style preferences and garment details are shared with
          Gemini.
        </p>
      )}
    </section>
  );
}
