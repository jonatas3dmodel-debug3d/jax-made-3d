import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { profileUrl, syncedAt } from "./artstation.js";
import { languages } from "./copy.js";
import { artstation, compareImages, email, featuredCreature, groupKeys, marqueeTools, robloxKinds, stats, whatsapp } from "./data.js";
import { buildGallery, buildRoblox, localImage } from "./gallery.js";
import { CountUp, prefersReducedMotion, usePauseOffscreen, useReveal, useScrollEffects, useScrollSpy } from "./hooks.jsx";
import { LangProvider, useLang } from "./i18n.jsx";
import { isSoundOn, onSoundChange, setSound, sfx } from "./sfx.js";
import { loadVisitors } from "./visitors.js";

const contactEndpoint = `https://formsubmit.co/ajax/${email}`;
const sectionIds = ["trabalhos", "roblox", "sobre", "experiencia", "contato"];
const navKeys = { trabalhos: "work", roblox: "roblox", sobre: "about", experiencia: "experience", contato: "contact" };
const cvPt = "/cv/Curriculo-Jonatas-Araujo-PT-BR.pdf";
const cvEn = "/cv/Jonatas-Araujo-English-CV.pdf";

const cvFor = (t) => (t.htmlLang === "en" ? cvEn : cvPt);
const whatsappLink = (text) => `https://wa.me/${whatsapp.number}?text=${encodeURIComponent(text)}`;

function Arrow() {
  return <span aria-hidden="true">↗</span>;
}

function WhatsAppIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="M12 2.4a9.6 9.6 0 0 0-8.3 14.4L2.4 21.6l4.9-1.3A9.6 9.6 0 1 0 12 2.4Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M8.7 7.7c.2-.4.5-.4.8-.4l.5.5.8 1.8-.6.9c.7 1.4 1.9 2.5 3.4 3.1l.9-.9 1.8.9c.1.3.1.6 0 .9-.2.6-1 1.2-1.8 1.1-3.2-.5-6.1-3.3-6.6-6.5 0-.5.1-1 .3-1.4Z" fill="currentColor" />
    </svg>
  );
}

/** Plays a muted loop only while it is on screen (and never with reduced motion). */
function useInViewPlay(ref, enabled = true) {
  useEffect(() => {
    const video = ref.current;
    if (!enabled || !video || prefersReducedMotion() || !("IntersectionObserver" in window)) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.25 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [ref, enabled]);
}

/* -------------------------------------------------------------------------------------------- */
function LangSwitch() {
  const { lang, setLang, t } = useLang();
  return (
    <div className="lang" role="group" aria-label={t.lang.label} translate="no">
      {languages.map((code) => (
        <button key={code} type="button" lang={code} aria-pressed={lang === code} aria-label={t.lang[code]} onClick={() => setLang(code)}>
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

/** Header switch for the synthesized interface sounds (src/sfx.js). Off until the visitor turns it on. */
function SoundToggle() {
  const { t } = useLang();
  const [on, setOn] = useState(isSoundOn);
  useEffect(() => onSoundChange(setOn), []);
  return (
    <button
      type="button"
      className={`sound${on ? " is-on" : ""}`}
      aria-pressed={on}
      aria-label={on ? t.nav.soundOn : t.nav.soundOff}
      data-nosfx
      onClick={() => {
        setSound(!on);
        if (!on) sfx.toggleOn();
      }}
    >
      <span className="sound__bars" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="sound__label">{t.nav.sound}</span>
    </button>
  );
}

function Header({ active }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    const onKey = (event) => event.key === "Escape" && close();
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  return (
    <header className={`topbar${open ? " is-open" : ""}`}>
      <span className="topbar__progress" aria-hidden="true" />
      <a className="brand" href="#top" aria-label={t.nav.brand} onClick={close}>
        <img src="/jax-made-logo.webp" alt="" width="42" height="42" />
        <span translate="no">
          JAX MADE <b>3D</b>
        </span>
      </a>

      <nav id="menu" className="topbar__nav" aria-label={t.nav.label}>
        {sectionIds.map((id, index) => (
          <a key={id} href={`#${id}`} aria-current={active === id ? "true" : undefined} onClick={close}>
            <small aria-hidden="true">{String(index + 1).padStart(2, "0")}</small>
            {t.nav[navKeys[id]]}
          </a>
        ))}
        <a href={artstation} target="_blank" rel="noreferrer" onClick={close}>
          {t.nav.artstation} <Arrow />
        </a>
        <a className="button button--primary topbar__nav-cta" href="#contato" onClick={close}>
          {t.nav.cta} <Arrow />
        </a>
      </nav>

      <div className="topbar__actions">
        <SoundToggle />
        <LangSwitch />
        <a className="button button--primary button--small topbar__cta" href="#contato">
          {t.nav.cta}
        </a>
        <button
          className="topbar__burger"
          type="button"
          aria-expanded={open}
          aria-controls="menu"
          aria-label={open ? t.nav.close : t.nav.open}
          onClick={() => setOpen((value) => !value)}
        >
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}

/** Vertical rail on the right edge: one dot per section, the line fills with the scroll (hooks.jsx). */
function Rail({ active }) {
  const { t } = useLang();
  const ids = ["top", ...sectionIds];
  const current = active ?? "top";
  return (
    <nav className="rail" aria-hidden="true">
      <span className="rail__line" aria-hidden="true">
        <span className="rail__fill" />
      </span>
      <ol>
        {ids.map((id) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={current === id ? "true" : undefined} tabIndex={-1}>
              <span className="rail__label">{id === "top" ? t.nav.home : t.nav[navKeys[id]]}</span>
              <i aria-hidden="true" />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function EyeIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </svg>
  );
}

/** Total de visitantes do portfólio (src/visitors.js). Se o serviço não responder, nada é exibido. */
function Visitors() {
  const { t } = useLang();
  const [total, setTotal] = useState(null);

  useEffect(() => {
    let alive = true;
    loadVisitors().then((value) => alive && setTotal(value));
    return () => {
      alive = false;
    };
  }, []);

  if (total === null) return null;
  return (
    <div className="visitors" title={t.visitors.note}>
      <EyeIcon />
      <strong translate="no">
        <CountUp value={total} />
      </strong>
      <span>{t.visitors.label(total)}</span>
    </div>
  );
}

/* -------------------------------------------------------------------------------------------- */
/** Before/after of the same Block 406 room: drag (or use the arrow keys) to wipe from the blockout to the final game. */
function Compare({ inCard = false }) {
  const { t } = useLang();
  const c = t.compare;
  const before = useMemo(() => localImage(compareImages.before, c.altBefore), [c]);
  const after = useMemo(() => localImage(compareImages.after, c.altAfter), [c]);
  const [pos, setPos] = useState(50);
  const touched = useRef(false);

  // One gentle sweep once it is on screen, so visitors notice it can be dragged. Stops as soon as someone touches it.
  const figureRef = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = figureRef.current;
    if (!node || !("IntersectionObserver" in window)) return setSeen(true);
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.5 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || prefersReducedMotion()) return undefined;
    let frame = 0;
    const start = performance.now() + (inCard ? 400 : 1600);
    const duration = 2600;
    const tick = (now) => {
      if (touched.current) return;
      const p = (now - start) / duration;
      if (p >= 1) {
        setPos(50);
        return;
      }
      if (p > 0) setPos(50 + Math.sin(p * Math.PI * 2) * 24 * (1 - p));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [seen, inCard]);

  const grab = () => {
    touched.current = true;
  };

  return (
    <figure ref={figureRef} className={`compare${inCard ? " compare--card" : ""}`} style={{ "--pos": `${pos}%` }}>
      <div className="compare__stage">
        <img className="compare__img" src={after.src} srcSet={after.srcSet} sizes="(max-width: 900px) 92vw, 46vw" width={after.width} height={after.height} alt={after.alt} loading={inCard ? "lazy" : undefined} decoding="async" />
        <img className="compare__img compare__img--before" src={before.src} srcSet={before.srcSet} sizes="(max-width: 900px) 92vw, 46vw" width={before.width} height={before.height} alt={before.alt} loading={inCard ? "lazy" : undefined} decoding="async" />
        <span className="compare__tag compare__tag--before" aria-hidden="true">
          {c.before}
        </span>
        <span className="compare__tag compare__tag--after" aria-hidden="true">
          {c.after}
        </span>
        <span className="compare__handle" aria-hidden="true">
          <i>‹ ›</i>
        </span>
        <input
          className="compare__range"
          type="range"
          min="0"
          max="100"
          step="1"
          value={Math.round(pos)}
          aria-label={c.label}
          onPointerDown={grab}
          onKeyDown={grab}
          onChange={(event) => {
            grab();
            setPos(Number(event.target.value));
            sfx.tick();
          }}
        />
      </div>
      <figcaption>
        <span>
          <b aria-hidden="true">↔</b> {c.hint}
        </span>
        <span translate="no">{c.caption}</span>
      </figcaption>
    </figure>
  );
}

/**
 * The hero's 3D island (src/diorama.js, three.js). Loaded after the page is idle so it never delays the first paint;
 * without WebGL it falls back to the Block 406 before/after slider.
 */
function Stage3D() {
  const { t } = useLang();
  const c = t.stage;
  const canvasRef = useRef(null);
  const controller = useRef(null);
  const [status, setStatus] = useState("loading"); // loading | ready | failed
  const [alive, setAlive] = useState(false);
  const [tris, setTris] = useState(null); // { blockout, alive }
  const coarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

  useEffect(() => {
    let cancelled = false;
    const probe = document.createElement("canvas");
    if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) {
      setStatus("failed");
      return undefined;
    }
    const start = () =>
      import("./diorama.js")
        .then(({ mountDiorama }) => {
          if (cancelled || !canvasRef.current) return;
          controller.current = mountDiorama(canvasRef.current, {
            reducedMotion: prefersReducedMotion(),
            onReady: setTris,
            onLife: (on, auto) => {
              setAlive(on);
              if (!auto) (on ? sfx.life : sfx.blockout)();
            },
          });
          setStatus("ready");
        })
        .catch(() => !cancelled && setStatus("failed"));
    const idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 1200 }) : window.setTimeout(start, 300);
    return () => {
      cancelled = true;
      if (window.cancelIdleCallback && window.requestIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      controller.current?.dispose();
      controller.current = null;
    };
  }, []);

  if (status === "failed") return <Compare />;
  return (
    <figure className={`stage${status === "ready" ? " is-ready" : ""}${alive ? " is-alive" : ""}`} aria-label={c.label}>
      <div className="stage__frame">
        <canvas ref={canvasRef} className="stage__canvas" aria-hidden="true" />
        <span className="stage__state" aria-live="polite">
          <i aria-hidden="true" /> {alive ? c.alive : c.blockout}
        </span>
        <button type="button" className="stage__toggle" data-nosfx onClick={() => controller.current?.toggle()} disabled={status !== "ready"}>
          {alive ? c.toBlockout : c.toLife} <span aria-hidden="true">✦</span>
        </button>
        <span className="stage__corner stage__corner--tl" aria-hidden="true" />
        <span className="stage__corner stage__corner--br" aria-hidden="true" />
      </div>
      <figcaption>
        <span>
          <b aria-hidden="true">⟲</b> {coarse ? c.hintTouch : c.hint}
        </span>
        {tris && <span translate="no">{c.tris((alive ? tris.alive : tris.blockout).toLocaleString(t.htmlLang))}</span>}
      </figcaption>
    </figure>
  );
}

function Hero() {
  const { t } = useLang();
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="hero__media" aria-hidden="true">
        <img className="hero__image" src="/work/environment-night.webp" alt="" width="1325" height="894" decoding="async" />
      </div>
      <div className="hero__veil" />
      <div className="hero__grid" aria-hidden="true" />

      <div className="hero__layout">
        <div className="hero__content">
          <span className="badge badge--outline">{t.hero.badge}</span>
          <p className="eyebrow">
            <i /> {t.hero.eyebrow}
          </p>
          <h1 id="hero-title">
            {t.hero.line1}
            <span>{t.hero.line2}</span>
          </h1>
          <ul className="roles" translate="no">
            {t.hero.roles.map((role) => (
              <li key={role}>{role}</li>
            ))}
          </ul>
          <p className="hero__text">{t.hero.text}</p>
          <div className="hero__actions">
            <a className="button button--primary" href="#trabalhos">
              {t.hero.explore} <span aria-hidden="true">↓</span>
            </a>
            <a className="button button--ghost" href="#contato">
              {t.hero.contact}
            </a>
          </div>
        </div>
        <Stage3D />
      </div>

      <div className="hero__bar">
        <ul className="hero__stats" aria-label={t.hero.summary}>
          {stats.map((stat, index) => (
            <li key={index}>
              <strong translate="no">
                <CountUp value={stat.value} suffix={stat.years ? t.hero.years : ""} />
              </strong>
              <span>{t.hero.stats[index]}</span>
            </li>
          ))}
        </ul>
        <div className="hero__status">
          <Visitors />
          <p className="availability">
            <i /> {t.hero.available}
          </p>
        </div>
      </div>
    </section>
  );
}

function Marquee() {
  const { t } = useLang();
  return (
    <section className="marquee" aria-label={t.marquee}>
      <ul className="sr-only">
        {marqueeTools.map((tool) => (
          <li key={tool}>{tool}</li>
        ))}
      </ul>
      <div className="marquee__track" aria-hidden="true" translate="no">
        {[0, 1].map((copyIndex) => (
          <div className="marquee__group" key={copyIndex}>
            {marqueeTools.map((tool) => (
              <span key={tool}>{tool}</span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------------------------- */
function LightboxFigure({ project, start = 0 }) {
  const { t } = useLang();
  const [current, setCurrent] = useState(Math.min(start, project.images.length - 1));
  const images = project.images;
  const shown = images[current] ?? images[0];
  const many = images.length > 1;

  return (
    <figure className="lightbox__figure">
      {shown.video ? (
        <div className="lightbox__stage lightbox__stage--video">
          <video
            key={shown.video}
            src={shown.video}
            poster={shown.poster}
            aria-label={shown.alt}
            playsInline
            preload="metadata"
            muted={shown.loop}
            loop={shown.loop}
            autoPlay={shown.loop && !prefersReducedMotion()}
            controls={!shown.loop || prefersReducedMotion()}
          />
        </div>
      ) : many ? (
        <button type="button" className="lightbox__stage" onClick={() => setCurrent((value) => (value + 1) % images.length)} aria-label={t.lightbox.stage(current + 1, images.length)}>
          <img src={shown.src} srcSet={shown.srcSet} sizes="(max-width: 1240px) 100vw, 1240px" alt={shown.alt} />
        </button>
      ) : (
        <img className="lightbox__single" src={shown.src} srcSet={shown.srcSet} sizes="(max-width: 1240px) 100vw, 1240px" alt={shown.alt} />
      )}
      {many && (
        <ul className="lightbox__thumbs" aria-label={t.lightbox.thumbs}>
          {images.map((image, index) => (
            <li key={image.src}>
              <button
                type="button"
                className={image.video ? "is-video" : undefined}
                aria-label={image.video ? t.lightbox.video(index + 1, images.length) : t.lightbox.thumb(index + 1, images.length)}
                aria-current={index === current ? "true" : undefined}
                onClick={() => setCurrent(index)}
              >
                <img src={image.thumb} alt="" loading="lazy" decoding="async" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <figcaption>
        <div>
          <small>{project.subtitle}</small>
          <h2 id="lightbox-title" translate="no">
            {project.title}
          </h2>
          <p>{project.description}</p>
          {project.role && (
            <p className="lightbox__role">
              <span>{t.lightbox.role}</span> {project.role}
            </p>
          )}
          {project.tags?.length > 0 && (
            <ul className="chips" aria-label={t.lightbox.tags}>
              {project.tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          )}
          {project.notes && (
            <div className="lightbox__notes">
              <span>{t.lightbox.notes}</span>
              <p>{project.notes}</p>
            </div>
          )}
          {project.externalUrl && (
            <a className="text-link" href={project.externalUrl} target="_blank" rel="noreferrer">
              {t.lightbox.play[project.store] ?? t.lightbox.play.itch} <Arrow />
            </a>
          )}
          {project.artstationUrl && (
            <a className="text-link" href={project.artstationUrl} target="_blank" rel="noreferrer">
              {t.lightbox.artstation} <Arrow />
            </a>
          )}
        </div>
      </figcaption>
    </figure>
  );
}

function Lightbox({ items, index, start, onChange, onClose }) {
  const { t } = useLang();
  const dialogRef = useRef(null);
  const project = items[index];

  useEffect(() => {
    const opener = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector(".lightbox__close")?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") onChange(-1);
      if (event.key === "ArrowRight") onChange(1);
      if (event.key === "Tab") {
        const focusable = [...dialogRef.current.querySelectorAll("button, a[href]")];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onChange, onClose]);

  return (
    <div
      className="lightbox"
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <button className="lightbox__close" type="button" onClick={onClose} aria-label={t.lightbox.closeLabel}>
        {t.lightbox.close} <span aria-hidden="true">×</span>
      </button>
      <button className="lightbox__nav lightbox__nav--prev" type="button" onClick={() => onChange(-1)} aria-label={t.lightbox.prev}>
        ←
      </button>
      <LightboxFigure key={project.key} project={project} start={start} />
      <span className="lightbox__counter" aria-live="polite">
        {String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
      </span>
      <button className="lightbox__nav lightbox__nav--next" type="button" onClick={() => onChange(1)} aria-label={t.lightbox.next}>
        →
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------------------------- */
/** A game as a full card: what it is, four highlights, my role, and the media (loop video or cover + thumbnails). */
function GameCard({ project, flip, onOpen }) {
  const { t } = useLang();
  const g = t.games;
  const card = g.cards[project.key];
  const videoRef = useRef(null);
  const loop = project.images.find((image) => image.video && image.loop);
  const walkthrough = project.images.findIndex((image) => image.video && !image.loop);
  useInViewPlay(videoRef, Boolean(loop));

  const stills = project.images.map((image, index) => ({ image, index })).filter(({ image }) => !image.video);
  const thumbs = stills.slice(1, 4);
  const main = loop ?? project.cover;
  const mainIndex = project.images.indexOf(main);

  if (!card) return null;
  return (
    <article className={`game reveal${flip ? " game--flip" : ""}`} aria-labelledby={`game-${project.key}`}>
      <div className="game__copy">
        <span className="game__kicker">{card.kicker}</span>
        <h4 id={`game-${project.key}`}>
          <span translate="no">{project.title}</span>
          <em className={`badge${card.tone ? ` badge--${card.tone}` : " badge--neutral"}`}>{card.badge}</em>
        </h4>
        <p className="game__tagline">{card.tagline}</p>
        {card.story && <p className="game__story">{card.story}</p>}
        <dl className="game__features">
          {card.features.map(([label, text]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        {card.result && (
          <p className={`game__result${card.tone === "gold" ? " is-gold" : ""}`}>
            <span className="game__result-icon" aria-hidden="true">
              {card.result.icon}
            </span>
            <span>
              <span className="sr-only">{g.result}: </span>
              {card.result.text}{" "}
              <a href={card.result.url} target="_blank" rel="noreferrer">
                {card.result.link} <Arrow />
              </a>
            </span>
          </p>
        )}
        {project.role && (
          <p className="game__role">
            <span>{g.roleLabel}</span> {project.role}
          </p>
        )}
        <ul className="chips">
          {project.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
        <div className="game__actions">
          {project.externalUrl && (
            <a className="button button--primary" href={project.externalUrl} target="_blank" rel="noreferrer">
              {t.lightbox.play[project.store] ?? t.lightbox.play.itch} <Arrow />
            </a>
          )}
          {walkthrough >= 0 && (
            <button type="button" className="button button--ghost" onClick={() => onOpen(walkthrough)}>
              {g.watch} <span aria-hidden="true">▶</span>
            </button>
          )}
          <button type="button" className="button button--ghost" onClick={() => onOpen(0)}>
            {g.gallery(project.images.length)}
          </button>
        </div>
      </div>

      <div className="game__media">
        {project.key === "block406" ? (
          <Compare inCard />
        ) : (
        <button type="button" className="game__main" onClick={() => onOpen(Math.max(mainIndex, 0))} aria-label={t.work.open(project.title)}>
          {loop ? (
            <video ref={videoRef} src={loop.video} poster={loop.poster} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />
          ) : (
            <img src={project.cover.src} srcSet={project.cover.srcSet} sizes="(max-width: 900px) 92vw, 640px" width={project.cover.width} height={project.cover.height} alt={project.cover.alt} loading="lazy" decoding="async" />
          )}
          <span className="game__zoom" aria-hidden="true">
            ＋
          </span>
        </button>
        )}
        {thumbs.length > 0 && (
          <ul className="game__thumbs">
            {thumbs.map(({ image, index }) => (
              <li key={image.src}>
                <button type="button" onClick={() => onOpen(index)} aria-label={t.lightbox.thumb(index + 1, project.images.length)}>
                  <img src={image.thumb} alt="" loading="lazy" decoding="async" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

/**
 * Featured creature with an on-demand 3D viewer (src/creature-viewer.js). Until the visitor clicks "View in 3D"
 * only the poster image is downloaded; three.js, the Draco decoder and the GLB come after the click.
 */
function CreatureFeature() {
  const { t } = useLang();
  const c = t.creature;
  const creature = featuredCreature;
  const canvasRef = useRef(null);
  const viewer = useRef(null);
  const [status, setStatus] = useState("idle"); // idle | loading | ready | failed
  const [progress, setProgress] = useState(0);
  const [tris, setTris] = useState(null);
  const [webgl, setWebgl] = useState(true);
  const coarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  const mb = (creature.bytes / 1e6).toLocaleString(t.htmlLang, { maximumFractionDigits: 1 });

  useEffect(() => {
    const probe = document.createElement("canvas");
    setWebgl(Boolean(probe.getContext("webgl2") || probe.getContext("webgl")));
    return () => viewer.current?.dispose();
  }, []);

  useEffect(() => {
    if (status !== "loading" || viewer.current) return undefined;
    let cancelled = false;
    import("./creature-viewer.js")
      .then(({ mountCreature }) => {
        if (cancelled || !canvasRef.current) return;
        viewer.current = mountCreature(canvasRef.current, {
          url: creature.model,
          decoderPath: creature.decoderPath,
          sizeHint: creature.bytes,
          reducedMotion: prefersReducedMotion(),
          onProgress: (p) => setProgress(Math.round(p * 100)),
          onReady: ({ triangles }) => {
            setTris(triangles);
            setStatus("ready");
          },
          onError: () => setStatus("failed"),
        });
      })
      .catch(() => !cancelled && setStatus("failed"));
    return () => {
      cancelled = true;
    };
  }, [status, creature]);

  // A failed load frees the GPU context right away instead of waiting for a retry or for unmount.
  useEffect(() => {
    if (status !== "failed") return;
    viewer.current?.dispose();
    viewer.current = null;
  }, [status]);

  const open = () => {
    sfx.open();
    setProgress(0);
    setStatus("loading");
  };
  const close = () => {
    sfx.close();
    viewer.current?.dispose();
    viewer.current = null;
    setStatus("idle");
  };
  const retry = () => {
    viewer.current?.dispose();
    viewer.current = null;
    setProgress(0);
    setStatus("loading");
  };

  const live = status === "loading" || status === "ready";
  return (
    <article className="game creature reveal" aria-labelledby="creature-title">
      <div className="game__copy">
        <span className="game__kicker">{c.kicker}</span>
        <h4 id="creature-title">
          <span translate="no">{creature.title}</span>
        </h4>
        <p className="game__tagline">{c.tagline}</p>
        <dl className="game__features">
          {c.features.map(([label, text]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <ul className="chips">
          {c.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      </div>

      <div className="game__media">
        <figure className={`creature__stage is-${status}`} aria-label={c.label}>
          <img
            className="creature__poster"
            src={creature.poster.src}
            srcSet={creature.poster.srcSet}
            sizes="(max-width: 900px) 92vw, 640px"
            width={creature.poster.width}
            height={creature.poster.height}
            alt={c.alt}
            loading="lazy"
            decoding="async"
          />
          {live && <canvas ref={canvasRef} className="creature__canvas" aria-hidden="true" />}
          {status === "loading" && (
            <span className="creature__progress" role="status">
              <span>{c.loading(progress)}</span>
              <i style={{ "--p": `${progress}%` }} aria-hidden="true" />
            </span>
          )}
          {status === "idle" && webgl && (
            <button type="button" className="creature__open" data-nosfx onClick={open}>
              <span aria-hidden="true">◈</span> {c.view} <small>{c.weight(mb)}</small>
            </button>
          )}
          {status === "ready" && (
            <button type="button" className="creature__close" data-nosfx onClick={close}>
              {c.close} <span aria-hidden="true">✕</span>
            </button>
          )}
          {status === "failed" && (
            <span className="creature__error" role="alert">
              {c.error}{" "}
              <button type="button" onClick={retry}>
                {c.retry}
              </button>
            </span>
          )}
        </figure>
        {status === "ready" && (
          <p className="creature__caption">
            <span>
              <b aria-hidden="true">⟲</b> {coarse ? c.hintTouch : c.hint}
            </span>
            {tris && <span translate="no">{c.tris(tris.toLocaleString(t.htmlLang))}</span>}
          </p>
        )}
      </div>
    </article>
  );
}

/** Leve inclinação 3D + brilho seguindo o ponteiro nos cards de projeto (`.project`). */
function tilt(event) {
  if (prefersReducedMotion()) return;
  const card = event.target.closest?.(".project");
  if (!card) return;
  const rect = card.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  card.style.setProperty("--tilt-x", `${(0.5 - y) * 2.2}deg`);
  card.style.setProperty("--tilt-y", `${(x - 0.5) * 2.2}deg`);
  card.style.setProperty("--shine-x", `${x * 100}%`);
  card.style.setProperty("--shine-y", `${y * 100}%`);
}
function untilt(event) {
  const card = event.target.closest?.(".project");
  if (!card || card.contains(event.relatedTarget)) return;
  card.style.setProperty("--tilt-x", "0deg");
  card.style.setProperty("--tilt-y", "0deg");
}

function Work({ curated, recent, onOpen }) {
  const { t } = useLang();

  return (
    <section className="work section" id="trabalhos" aria-labelledby="work-title">
      <div className="section__head reveal">
        <div>
          <span className="section__index">01 · {t.nav.work}</span>
          <h2 id="work-title">{t.work.title}</h2>
        </div>
        <p>{t.work.text}</p>
      </div>

      <nav className="filters reveal" aria-label={t.work.groupNav}>
        {groupKeys.map((key) => (
          <a key={key} href={`#grupo-${key}`}>
            {t.work.groups[key].title} <small>{String(curated.filter((p) => p.group === key).length).padStart(2, "0")}</small>
          </a>
        ))}
      </nav>

      {groupKeys.map((key) => {
        const list = curated.filter((p) => p.group === key);
        return (
          <div className="work-group" id={`grupo-${key}`} key={key} role="group" aria-labelledby={`grupo-${key}-title`}>
            <header className="work-group__head reveal">
              <h3 id={`grupo-${key}-title`}>{t.work.groups[key].title}</h3>
              <p>{t.work.groups[key].text}</p>
            </header>
            {key === "games" ? (
              <div className="games">
                {list.map((project, index) => (
                  <GameCard key={project.key} project={project} flip={index % 2 === 1} onOpen={(start) => onOpen("work", curated.indexOf(project), start)} />
                ))}
              </div>
            ) : (
              <>
              {key === "creatures" && <CreatureFeature />}
              <div className="project-grid is-uniform" onPointerMove={tilt} onPointerOut={untilt}>
                {list.map((project, index) => (
                  <button
                    type="button"
                    className="project reveal"
                    key={project.key}
                    onClick={() => onOpen("work", curated.indexOf(project))}
                    aria-label={t.work.open(project.title)}
                    style={{ "--reveal-delay": `${(index % 2) * 110}ms` }}
                  >
                    <img
                      src={project.cover.src}
                      srcSet={project.cover.srcSet}
                      sizes="(max-width: 900px) 100vw, 615px"
                      width={project.cover.width}
                      height={project.cover.height}
                      alt={project.cover.alt}
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="project__shade" />
                    <span className="project__shine" aria-hidden="true" />
                    {project.images.length > 1 && <span className="project__count">{t.work.items(project.images.length)}</span>}
                    <span className="project__copy">
                      <small>{project.subtitle}</small>
                      <strong translate="no">{project.title}</strong>
                    </span>
                    <span className="project__open" aria-hidden="true">
                      ＋
                    </span>
                  </button>
                ))}
              </div>
              </>
            )}
          </div>
        );
      })}

      <Recent items={recent} onOpen={(index) => onOpen("recent", index)} />

      <a className="text-link reveal" href="#contato">
        {t.work.cta} <Arrow />
      </a>
    </section>
  );
}

/* -------------------------------------------------------------------------------------------- */
/* Roblox ("Bloco a Bloco"): galeria filtrável; VFX tocam mudos só na tela, a galeria abre com som. */
function RobloxCard({ project, order, onOpen }) {
  const { t } = useLang();
  const videoRef = useRef(null);
  useInViewPlay(videoRef, Boolean(project.preview));
  const { cover, hover } = project;
  const sizes = project.full ? "(max-width: 1280px) 100vw, 1240px" : project.wide ? "(max-width: 900px) 100vw, 620px" : "(max-width: 900px) 50vw, 310px";

  return (
    <button
      type="button"
      className={`project rbx-card${project.wide ? " is-wide" : ""}${project.full ? " is-full" : ""}${project.preview ? " is-video" : ""}`}
      onClick={onOpen}
      aria-label={t.roblox.open(project.title)}
      style={{ "--i": order }}
    >
      {project.preview ? (
        <video ref={videoRef} src={project.preview} poster={cover.src} muted loop playsInline preload="none" aria-hidden="true" />
      ) : (
        <>
          <img src={cover.src} srcSet={cover.srcSet} sizes={sizes} width={cover.width} height={cover.height} alt={cover.alt} loading="lazy" decoding="async" />
          {hover && <img className="rbx-card__alt" src={hover.src} srcSet={hover.srcSet} sizes={sizes} alt="" loading="lazy" decoding="async" />}
        </>
      )}
      <span className="project__shade" />
      <span className="project__shine" aria-hidden="true" />
      <span className="rbx-card__tags">
        <span>{t.roblox.kinds[project.kind].one}</span>
        {project.game && <span className="is-game">{project.game}</span>}
        {project.images.some((image) => image.video && !image.loop) && <span className="is-sound">♪ {t.roblox.sound}</span>}
      </span>
      {project.images.length > 1 && <span className="project__count">{t.work.items(project.images.length)}</span>}
      <span className="project__copy">
        <strong translate="no">{project.title}</strong>
      </span>
      <span className="project__open" aria-hidden="true">
        ＋
      </span>
    </button>
  );
}

function Roblox({ items, onOpen }) {
  const { t } = useLang();
  const r = t.roblox;
  const [kind, setKind] = useState("all");
  const shown = kind === "all" ? items : items.filter((project) => project.kind === kind);
  const kinds = robloxKinds.filter((key) => items.some((project) => project.kind === key));
  const groups = kinds.filter((key) => kind === "all" || kind === key).map((key) => [key, shown.filter((project) => project.kind === key)]);
  const filters = [["all", r.all, items.length], ...kinds.map((key) => [key, r.kinds[key].title, items.filter((p) => p.kind === key).length])];

  return (
    <section className="roblox section" id="roblox" aria-labelledby="roblox-title">
      <div className="section__head reveal">
        <div>
          <span className="section__index">02 · {r.nav}</span>
          <h2 id="roblox-title">{r.title}</h2>
        </div>
        <p>{r.text}</p>
      </div>

      <div className="filters rbx-filters reveal" role="group" aria-label={r.filterLabel}>
        {filters.map(([key, label, count]) => (
          <button key={key} type="button" aria-pressed={kind === key} onClick={() => setKind(key)}>
            {label} <small>{String(count).padStart(2, "0")}</small>
          </button>
        ))}
      </div>

      {/* re-keyed by filter: the cards play their entrance again */}
      <div className="rbx-groups" key={kind}>
        {groups.map(([key, list]) => (
          <div className="rbx-group" key={key} role="group" aria-labelledby={`rbx-${key}`}>
            <header className="rbx-group__head">
              <h3 id={`rbx-${key}`}>{r.kinds[key].title}</h3>
              <p>{r.kinds[key].text}</p>
            </header>
            <div className="rbx-grid" onPointerMove={tilt} onPointerOut={untilt}>
              {list.map((project, order) => (
                <RobloxCard key={project.key} project={project} order={order} onOpen={() => onOpen("roblox", shown.indexOf(project), 0, shown)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Recent({ items, onOpen }) {
  const { lang, t } = useLang();
  if (!items.length) return null;
  const updated = syncedAt
    ? new Date(syncedAt).toLocaleDateString(lang === "pt" ? "pt-BR" : "en-US", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <div className="recent reveal">
      <div className="recent__head">
        <div>
          <h3>{t.recent.title}</h3>
          <p>
            {t.recent.text} {updated && t.recent.updated(updated)}
          </p>
        </div>
        <a className="button button--ghost button--small" href={profileUrl} target="_blank" rel="noreferrer">
          {t.recent.profile} <Arrow />
        </a>
      </div>
      <div className="recent__grid">
        {items.map((project) => (
          <button type="button" className="recent-card" key={project.key} onClick={() => onOpen(items.indexOf(project))} aria-label={t.recent.card(project.title, project.images.length)}>
            <img src={project.cover.src} alt={project.cover.alt} loading="lazy" decoding="async" />
            <span className="recent-card__meta">
              <small>
                {project.subtitle.replace("ArtStation · ", "")} · {t.work.images(project.images.length)}
              </small>
              <strong translate="no">{project.title}</strong>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------------------------- */
function About() {
  const { t } = useLang();
  return (
    <section className="about section" id="sobre" aria-labelledby="about-title">
      <div className="about__intro reveal">
        <span className="section__index">03 · {t.about.kicker}</span>
        <h2 id="about-title">
          {t.about.h2a} <em>{t.about.h2b}</em>
        </h2>
        <p className="about__body">{t.about.body1}</p>
        <p className="about__body">{t.about.body2}</p>
        <a className="button button--ghost" href={artstation} target="_blank" rel="noreferrer">
          {t.about.link} <Arrow />
        </a>
      </div>

      <div className="toolkit reveal" style={{ "--reveal-delay": "120ms" }}>
        <h3>{t.about.toolkitTitle}</h3>
        <dl>
          {t.about.toolkit.map(({ group, items }) => (
            <div key={group}>
              <dt>{group}</dt>
              <dd>
                <ul className="chips">
                  {items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="disciplines">
        {t.about.disciplines.map(([number, title, text]) => (
          <article className="reveal" key={number} style={{ "--reveal-delay": `${Number(number) * 70}ms` }}>
            <span>{number}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------------------------- */
function Experience() {
  const { t } = useLang();
  const e = t.experience;
  return (
    <section className="experience section" id="experiencia" aria-labelledby="experience-title">
      <div className="experience__head reveal">
        <span className="section__index">04 · {t.nav.experience}</span>
        <h2 id="experience-title">{e.title}</h2>
        <p>{e.text}</p>
        <a className="button button--ghost" href={cvFor(t)} target="_blank" rel="noreferrer">
          {e.resume} <Arrow />
        </a>
      </div>

      <div className="experience__body">
        <ol className="timeline">
          {e.items.map((item) => (
            <li className="reveal" key={item.place}>
              <span className="timeline__when">{item.when}</span>
              <h3>{item.role}</h3>
              <p className="timeline__place" translate="no">
                {item.place}
              </p>
              <ul>
                {item.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>

        <div className="experience__block reveal">
          <h3>{e.freelanceTitle}</h3>
          <div className="cards">
            {e.freelance.map((item) => (
              <article key={item.name} className={item.clients && "has-clients"}>
                <small>{item.role}</small>
                <h4 translate="no">{item.name}</h4>
                <p>{item.text}</p>
                {item.clients && (
                  <div className="clients">
                    <span>{item.clientsLabel}</span>
                    <ul>
                      {item.clients.map((client) => (
                        <li key={client} translate="no">
                          {client}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>

        <div className="experience__block reveal">
          <h3>{e.beyondTitle}</h3>
          <p className="experience__note">{e.beyondText}</p>
          <div className="cards">
            {e.beyond.map((item) => (
              <article key={item.name}>
                <small>{item.role}</small>
                <h4>{item.name}</h4>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="experience__block reveal">
          <h3>{e.educationTitle}</h3>
          <div className="cards cards--two">
            {e.education.map((item) => (
              <article key={item.title}>
                <small>{item.note}</small>
                <h4>{item.title}</h4>
                <p translate="no">{item.place}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------------------------- */
function Contact() {
  const { t } = useLang();
  const c = t.contact;
  const [sendStatus, setSendStatus] = useState("idle");

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    formData.append("_subject", c.subject);
    formData.append("_template", "table");
    formData.append("_captcha", "false");
    formData.append("_url", window.location.href);

    setSendStatus("sending");

    try {
      const response = await fetch(contactEndpoint, { method: "POST", body: formData, headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("send failed");
      form.reset();
      setSendStatus("success");
    } catch {
      setSendStatus("error");
    }
  };

  return (
    <section className="contact section" id="contato" aria-labelledby="contact-title">
      <div className="contact__panel">
        <div className="contact__visual reveal">
          <img src="/profile/jonatas-araujo.webp" alt={c.portrait} width="600" height="800" loading="lazy" />
        </div>
        <div className="contact__copy reveal" style={{ "--reveal-delay": "120ms" }}>
          <span className="section__index">05 · {t.nav.contact}</span>
          <p className="contact__pre">{c.pre}</p>
          <h2 id="contact-title">{c.h2}</h2>

          <div className="contact__quick">
            <span className="contact__quick-label">{c.quickLabel}</span>
            <div className="contact__quick-row">
              <a className="button button--whatsapp" href={whatsappLink(c.whatsappText)} target="_blank" rel="noreferrer">
                <WhatsAppIcon /> {c.whatsapp} <Arrow />
              </a>
              <span className="contact__number" translate="no">
                {whatsapp.display}
              </span>
            </div>
            <span className="contact__or">{c.or}</span>
          </div>

          <form className="contact-form" onSubmit={handleSubmit}>
            <div className="contact-form__row">
              <label>
                <span>{c.name}</span>
                <input type="text" name="name" autoComplete="name" placeholder={c.namePh} required />
              </label>
              <label>
                <span>{c.email}</span>
                <input type="email" name="email" autoComplete="email" placeholder={c.emailPh} required />
              </label>
            </div>
            <label>
              <span>{c.message}</span>
              <textarea name="message" rows="5" placeholder={c.messagePh} required />
            </label>
            <input className="contact-form__honey" type="text" name="_honey" tabIndex="-1" autoComplete="off" aria-hidden="true" />
            <div className="contact-form__footer">
              <button className="button button--primary" type="submit" disabled={sendStatus === "sending"}>
                {sendStatus === "sending" ? c.sending : c.send} <Arrow />
              </button>
              <p className={`contact-form__status contact-form__status--${sendStatus}`} role="status">
                {sendStatus === "success" && c.ok}
                {sendStatus === "error" && c.fail}
              </p>
            </div>
          </form>

          <div className="contact__resources">
            <span>{c.resources}</span>
            <div className="contact__actions">
              <a className="button button--ghost button--small" href={cvPt} target="_blank" rel="noreferrer">
                {c.cvPt} <Arrow />
              </a>
              <a className="button button--ghost button--small" href={cvEn} target="_blank" rel="noreferrer">
                {c.cvEn} <Arrow />
              </a>
              <a className="button button--ghost button--small" href={artstation} target="_blank" rel="noreferrer">
                {c.artstation} <Arrow />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------------------------- */
function Footer() {
  const { t } = useLang();
  return (
    <footer>
      <a className="brand" href="#top">
        <img src="/jax-made-logo.webp" alt="" width="42" height="42" />
        <span translate="no">
          JAX MADE <b>3D</b>
        </span>
      </a>
      <p>{t.footer.rights(new Date().getFullYear())}</p>
      <div>
        <a href={whatsappLink(t.contact.whatsappText)} target="_blank" rel="noreferrer">
          {t.footer.whatsapp}
        </a>
        <a href={artstation} target="_blank" rel="noreferrer">
          ArtStation
        </a>
        <a href="#contato">{t.footer.contact}</a>
        <a href="#top">{t.footer.top}</a>
      </div>
    </footer>
  );
}

/* -------------------------------------------------------------------------------------------- */
const GLOW_SELECTOR = ".game, .disciplines article, .toolkit, .contact__panel, .timeline li, .stage__frame";
const SOUND_SELECTOR = "a[href], button, input[type=range], .project";

/**
 * Page-wide interface effects with two delegated listeners: a light that follows the pointer inside cards
 * (CSS --mx/--my) and the hover/click sounds. Mouse only; nothing runs on touch.
 */
function useInterfaceFx(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    let lastSound = null;
    let frame = 0;
    let pending = null;

    const onMove = (event) => {
      if (event.pointerType !== "mouse") return;
      pending = event;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const card = pending.target.closest?.(GLOW_SELECTOR);
        if (card) {
          const rect = card.getBoundingClientRect();
          card.style.setProperty("--mx", `${pending.clientX - rect.left}px`);
          card.style.setProperty("--my", `${pending.clientY - rect.top}px`);
        }
      });
    };
    const onOver = (event) => {
      if (event.pointerType !== "mouse") return;
      const target = event.target.closest?.(SOUND_SELECTOR);
      if (target && target !== lastSound && !target.closest("[data-nosfx]")) sfx.hover();
      lastSound = target;
    };
    const onClick = (event) => {
      const target = event.target.closest?.("a[href], button");
      if (target && !target.closest("[data-nosfx]")) sfx.click();
    };

    root.addEventListener("pointermove", onMove, { passive: true });
    root.addEventListener("pointerover", onOver, { passive: true });
    root.addEventListener("click", onClick, true);
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerover", onOver);
      root.removeEventListener("click", onClick, true);
    };
  }, [rootRef]);
}

function Home() {
  const { lang, t } = useLang();
  const rootRef = useRef(null);
  const [box, setBox] = useState(null); // { list: "work" | "recent" | "roblox", index, start, items? }
  const active = useScrollSpy(sectionIds, lang);

  const gallery = useMemo(() => buildGallery(lang), [lang]);
  const roblox = useMemo(() => buildRoblox(lang), [lang]);
  const items = gallery.curated;
  const listOf = useCallback((current) => current.items ?? (current.list === "recent" ? gallery.recent : items), [gallery, items]);
  const boxItems = box ? listOf(box) : items;

  useScrollEffects(rootRef, lang);
  usePauseOffscreen(rootRef, ".hero, .marquee, .contact", lang);
  useReveal(rootRef, [lang]);

  useInterfaceFx(rootRef);

  // `subset`: a lista que o visitante está vendo (ex.: Roblox filtrado); as setas navegam só dentro dela
  const openBox = useCallback((list, index, start = 0, subset) => {
    sfx.open();
    setBox({ list, index, start, items: subset });
  }, []);
  const changeProject = useCallback(
    (direction) =>
      setBox((current) => {
        const length = listOf(current).length;
        return { ...current, start: 0, index: (current.index + direction + length) % length };
      }),
    [listOf],
  );
  const closeLightbox = useCallback(() => {
    sfx.close();
    setBox(null);
  }, []);

  return (
    <div className="site-shell" ref={rootRef}>
      <a className="skip-link" href="#conteudo">
        {t.skip}
      </a>
      <div className="cursor-aura" aria-hidden="true" />

      {/* keyed by language: React remounts the page instead of patching text nodes (safe with browser auto-translate) */}
      <div className="site-content" key={lang}>
        <Header active={active} />
        <Rail active={active} />

        <main id="conteudo" tabIndex="-1">
          <Hero />
          <Marquee />
          <Work curated={gallery.curated} recent={gallery.recent} onOpen={openBox} />
          <Roblox items={roblox} onOpen={openBox} />
          <About />
          <Experience />
          <Contact />
        </main>

        <Footer />
      </div>

      {box && boxItems[box.index] && <Lightbox items={boxItems} index={box.index} start={box.start ?? 0} onChange={changeProject} onClose={closeLightbox} />}
    </div>
  );
}

export default function App() {
  return (
    <LangProvider>
      <Home />
    </LangProvider>
  );
}
