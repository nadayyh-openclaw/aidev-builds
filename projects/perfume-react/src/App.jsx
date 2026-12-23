import { useEffect, useState } from 'react';
import Bottle from './components/Bottle.jsx';
import { products, tiers } from './data.js';

const tickerItems = [
  'Small-batch blended',
  'Vegan formula',
  'Refillable glass',
  'Seoul — Grasse',
  '20% Eau de Parfum',
  '8+ hours of scent',
];

export default function App() {
  const [activeProductId, setActiveProductId] = useState(products[0].id);
  const activeProduct = products.find((product) => product.id === activeProductId) ?? products[0];

  useEffect(() => {
    const nodes = document.querySelectorAll('[data-reveal]');

    if (!('IntersectionObserver' in window)) {
      nodes.forEach((node) => node.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  const showNotesFor = (id) => {
    setActiveProductId(id);
    window.requestAnimationFrame(() => {
      document.getElementById('notes')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <div className="site" id="top">
      <header className="site-header">
        <div className="container site-header__inner">
          <a className="brand" href="#top" aria-label="NOCTURNE 홈">
            <span className="brand__mark" aria-hidden="true">
              N
            </span>
            <span className="brand__name">
              NOCTURNE
              <small>Maison de Parfum</small>
            </span>
          </a>

          <nav className="site-nav" aria-label="주요 메뉴">
            <a href="#collection">컬렉션</a>
            <a href="#notes">노트</a>
            <a href="#atelier">아틀리에</a>
          </nav>

          <a className="header-cta" href="#collection">
            향 찾기 <span aria-hidden="true">↗</span>
          </a>
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__ambient" aria-hidden="true" />
          <div className="container hero__inner">
            <div className="hero__copy">
              <p className="eyebrow">
                <span className="eyebrow__line" aria-hidden="true" />
                Maison de Parfum · Seoul
              </p>
              <h1 id="hero-title">
                어둠이 깊어질수록
                <br />
                향은 더 <em>선명해진다.</em>
              </h1>
              <p className="hero__lead">
                낮의 소음이 사라진 자리, 피부 위에 천천히 피어나는 세 가지 향.
                NOCTURNE은 밤의 온도와 기억을 병에 담습니다.
              </p>
              <div className="hero__actions">
                <a className="btn btn--primary" href="#collection">
                  컬렉션 둘러보기 <span aria-hidden="true">→</span>
                </a>
                <a className="btn btn--ghost" href="#notes">
                  노트 알아보기
                </a>
              </div>
              <dl className="hero__stats">
                <div>
                  <dt>20%</dt>
                  <dd>Eau de Parfum 농도</dd>
                </div>
                <div>
                  <dt>8H+</dt>
                  <dd>잔향 지속 시간</dd>
                </div>
                <div>
                  <dt>100%</dt>
                  <dd>비건 포뮬러</dd>
                </div>
              </dl>
            </div>

            <div className="hero__visual" role="img" aria-label="NOCTURNE 대표 향수 벨벳 엠버">
              <div className="hero__orbit hero__orbit--one" aria-hidden="true" />
              <div className="hero__orbit hero__orbit--two" aria-hidden="true" />
              <div className="hero__bottle-wrap">
                <Bottle product={products[0]} size="hero" />
              </div>

              <div className="floating-note floating-note--top" aria-hidden="true">
                <span>TOP</span>
                <b>{products[0].notes.top[0].ko}</b>
              </div>
              <div className="floating-note floating-note--heart" aria-hidden="true">
                <span>HEART</span>
                <b>{products[0].notes.heart[1].ko}</b>
              </div>
              <div className="floating-note floating-note--base" aria-hidden="true">
                <span>BASE</span>
                <b>{products[0].notes.base[0].ko}</b>
              </div>

              <div className="hero__seal" aria-hidden="true">
                <strong>20%</strong>
                <span>EAU DE PARFUM</span>
              </div>
            </div>
          </div>

          <a className="hero__scroll" href="#collection">
            <span className="hero__scroll-line" aria-hidden="true" />
            Scroll to discover
          </a>
        </section>

        <div className="ticker" aria-hidden="true">
          <div className="ticker__track">
            {[0, 1].map((group) => (
              <div className="ticker__group" key={group}>
                {tickerItems.map((item) => (
                  <span className="ticker__item" key={`${group}-${item}`}>
                    {item}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        <section className="section collection" id="collection" aria-labelledby="collection-title">
          <div className="container">
            <div className="section-head" data-reveal>
              <div>
                <p className="eyebrow">01 — The Collection</p>
                <h2 id="collection-title">
                  세 가지 밤,
                  <br />
                  <em>세 가지 온도.</em>
                </h2>
              </div>
              <p className="section-head__desc">
                따뜻한 앰버, 어두운 로즈, 건조한 우디. 각기 다른 밤의 공기를 한 병에
                담았습니다. 오늘의 기분에 맞는 향을 골라보세요.
              </p>
            </div>

            <div className="product-grid">
              {products.map((product, index) => (
                <div
                  className="product-card-wrap"
                  key={product.id}
                  data-reveal
                  style={{ transitionDelay: `${index * 90}ms` }}
                >
                  <article
                    className="product-card"
                    style={{
                      '--accent': product.palette.accent,
                      '--glow': product.palette.glow,
                    }}
                  >
                    <div className="product-card__top">
                      <span className="product-card__index">{product.index}</span>
                      <span className="product-card__badge">{product.badge}</span>
                    </div>

                    <div className="product-card__visual">
                      <Bottle product={product} size="card" />
                    </div>

                    <div className="product-card__body">
                      <p className="product-card__family">{product.family}</p>
                      <h3>{product.name}</h3>
                      <p className="product-card__ko">
                        {product.korean} — {product.tagline}
                      </p>
                      <p className="product-card__notes">{product.cardNotes}</p>

                      <div className="product-card__footer">
                        <div>
                          <span className="price">{product.price}</span>
                          <span className="size">{product.size}</span>
                        </div>
                        <button
                          type="button"
                          className="product-card__link"
                          onClick={() => showNotesFor(product.id)}
                          aria-label={`${product.korean} 노트 보기`}
                        >
                          노트 보기 <span aria-hidden="true">↗</span>
                        </button>
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section notes" id="notes" aria-labelledby="notes-title">
          <div className="container notes__inner">
            <div className="notes__intro" data-reveal>
              <p className="eyebrow">02 — The Notes</p>
              <h2 id="notes-title">
                향은 한 번에
                <br />
                <em>도착하지 않는다.</em>
              </h2>
              <p className="notes__lead">
                퍼퓸은 탑, 하트, 베이스 노트가 시간차를 두고 피어납니다. 같은 향이라도
                피부의 온도와 시간에 따라 전혀 다른 표정을 보여주죠. 제품을 골라 각 향의
                구조를 확인해보세요.
              </p>

              <div className="notes__tabs" role="tablist" aria-label="제품별 노트 선택">
                {products.map((product) => {
                  const selected = product.id === activeProduct.id;
                  return (
                    <button
                      key={product.id}
                      type="button"
                      role="tab"
                      id={`tab-${product.id}`}
                      aria-selected={selected}
                      aria-controls={`panel-${product.id}`}
                      tabIndex={selected ? 0 : -1}
                      className="notes__tab"
                      onClick={() => setActiveProductId(product.id)}
                    >
                      {product.korean}
                    </button>
                  );
                })}
              </div>

              <dl className="notes__meta">
                <div>
                  <dt>Longevity</dt>
                  <dd>{activeProduct.longevity}</dd>
                </div>
                <div>
                  <dt>Sillage</dt>
                  <dd>{activeProduct.sillage}</dd>
                </div>
              </dl>
            </div>

            <div
              className="notes__panel"
              role="tabpanel"
              id={`panel-${activeProduct.id}`}
              aria-labelledby={`tab-${activeProduct.id}`}
              key={activeProduct.id}
              style={{
                '--accent': activeProduct.palette.accent,
                '--glow': activeProduct.palette.glow,
              }}
            >
              <div className="notes__panel-head">
                <div>
                  <span className="notes__panel-index">{activeProduct.index}</span>
                  <h3>{activeProduct.name}</h3>
                  <p>
                    {activeProduct.korean} · {activeProduct.family}
                  </p>
                </div>
                <span className="notes__panel-price">{activeProduct.price}</span>
              </div>

              <p className="notes__panel-desc">{activeProduct.description}</p>

              <div className="notes__timeline" aria-hidden="true">
                <div className="notes__timeline-bar">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="notes__timeline-labels">
                  <span>0 min</span>
                  <span>15 min</span>
                  <span>2 hrs</span>
                  <span>8 hrs</span>
                </div>
              </div>

              <div className="notes__tiers">
                {tiers.map((tier, index) => (
                  <div className={`note-tier note-tier--${tier.key}`} key={tier.key}>
                    <div className="note-tier__label">
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      <div>
                        <strong>
                          {tier.ko} <small>{tier.label}</small>
                        </strong>
                        <small>{tier.time}</small>
                      </div>
                    </div>

                    <div className="note-tier__notes">
                      {activeProduct.notes[tier.key].map((note) => (
                        <span className="note-pill" key={note.en}>
                          <b>{note.ko}</b>
                          <small>{note.en}</small>
                        </span>
                      ))}
                    </div>

                    <p className="note-tier__desc">{tier.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="section atelier" id="atelier" aria-labelledby="atelier-title">
          <div className="container atelier__inner">
            <div className="atelier__copy" data-reveal>
              <p className="eyebrow">03 — The Atelier</p>
              <h2 id="atelier-title" className="atelier__quote">
                “향은 기억을 입는
                <br />
                가장 <em>조용한 방법</em>이다.”
              </h2>
              <p className="atelier__lead">
                NOCTURNE은 서울의 작은 아틀리에에서 소량으로 블렌딩합니다. 합성 향료에
                의존하지 않고 원료 본연의 결을 살리며, 밤의 공기처럼 은은하지만 오래
                남는 향을 만듭니다.
              </p>
              <p className="atelier__signature">NOCTURNE Atelier · Seoul</p>
            </div>

            <div className="craft-grid" data-reveal>
              <div className="craft-card">
                <span>01</span>
                <div>
                  <h3>Small-batch</h3>
                  <p>한 번에 소량만 블렌딩해 원료의 신선함과 균일한 품질을 지킵니다.</p>
                </div>
              </div>
              <div className="craft-card">
                <span>02</span>
                <div>
                  <h3>20% Concentration</h3>
                  <p>오 드 퍼퓸 농도로 하루 종일 은은하게 이어지는 잔향을 완성합니다.</p>
                </div>
              </div>
              <div className="craft-card">
                <span>03</span>
                <div>
                  <h3>Refillable Glass</h3>
                  <p>재충전 가능한 유리병과 최소한의 패키징으로 낭비를 줄였습니다.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="cta-band" aria-labelledby="cta-title">
          <div className="container">
            <div className="cta-band__inner" data-reveal>
              <div>
                <p className="eyebrow">Find your night</p>
                <h2 id="cta-title">
                  오늘 밤, 어떤 향을
                  <br />
                  <em>남기시겠어요?</em>
                </h2>
              </div>
              <a className="btn btn--primary" href="#collection">
                컬렉션 다시 보기 <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="site-footer__inner">
            <a className="footer-brand" href="#top">
              NOCTURNE
              <small>Maison de Parfum</small>
            </a>
            <nav className="footer-nav" aria-label="푸터 메뉴">
              <a href="#collection">컬렉션</a>
              <a href="#notes">노트</a>
              <a href="#atelier">아틀리에</a>
            </nav>
          </div>
          <div className="footer-copy">
            <span>© 2026 NOCTURNE. All rights reserved.</span>
            <span>Seoul, Korea — Crafted for the quiet hours.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
