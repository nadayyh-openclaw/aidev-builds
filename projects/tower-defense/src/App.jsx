import { useEffect, useRef, useState } from 'react';
import GameCanvas from './components/GameCanvas.jsx';
import { TowerDefenseEngine } from './game/engine.js';
import {
  TOWER_ORDER,
  TOWER_TYPES,
  ENEMY_ORDER,
  ENEMY_TYPES,
  MAX_TOWER_LEVEL,
  getWaveDef,
  getWaveComposition,
  getWaveSize,
} from './game/config.js';

function CoinIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M12 7.2v9.6M14.8 9.6c-.4-1-1.4-1.6-2.8-1.6-1.6 0-2.8.8-2.8 2 0 1.3 1.2 1.7 2.8 2 1.6.3 2.8.7 2.8 2 0 1.2-1.2 2-2.8 2-1.4 0-2.4-.6-2.8-1.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 19.5S5 15.4 5 10.4A4 4 0 0 1 12 7.8a4 4 0 0 1 7 2.6c0 5-7 9.1-7 9.1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M9 11.2h2l.8-1.8 1.2 3.4.8-1.6H15" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WaveIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 8.5 12 4l7 4.5-7 4.5-7-4.5Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="m5 13 7 4.5 7-4.5M5 17l7 3.5 7-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity=".62" />
    </svg>
  );
}

function ScoreIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function TowerGlyph({ type }) {
  const def = TOWER_TYPES[type];
  const color = def.color;

  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      {type === 'basic' && (
        <>
          <circle cx="24" cy="25" r="16" fill="#0c1c2c" stroke={color} strokeOpacity=".6" strokeWidth="1.8" />
          <circle cx="24" cy="25" r="11" fill="#123246" stroke="rgba(255,255,255,.1)" />
          <rect x="21.6" y="3" width="4.8" height="24" rx="2.4" fill="#8fded3" stroke="rgba(4,12,20,.5)" />
          <rect x="19.8" y="2" width="8.4" height="5" rx="2" fill="#e9fffb" />
          <circle cx="24" cy="25" r="7" fill="#1b3d4f" stroke={color} strokeWidth="1.6" />
          <circle cx="24" cy="25" r="2.8" fill={color} />
        </>
      )}
      {type === 'sniper' && (
        <>
          <polygon
            points="30.3,7.2 40.8,17.7 40.8,30.3 30.3,40.8 17.7,40.8 7.2,30.3 7.2,17.7 17.7,7.2"
            fill="#121327"
            stroke={color}
            strokeOpacity=".62"
            strokeWidth="1.8"
          />
          <polygon points="28.6,13.5 34.5,19.4 34.5,28.6 28.6,34.5 19.4,34.5 13.5,28.6 13.5,19.4 19.4,13.5" fill="#1b1b38" />
          <rect x="22.4" y="2" width="3.2" height="26" rx="1.6" fill="#d5c9ff" stroke="rgba(8,8,22,.5)" />
          <rect x="20.4" y="2" width="7.2" height="5.2" rx="2" fill={color} />
          <rect x="25.5" y="8.5" width="5" height="8" rx="1.6" fill={color} fillOpacity=".72" />
          <circle cx="24" cy="27" r="6.2" fill="#2b2656" stroke={color} strokeWidth="1.6" />
          <circle cx="24" cy="27" r="2.5" fill="#e4dcff" />
        </>
      )}
      {type === 'cannon' && (
        <>
          <polygon points="24,5 40.5,14.5 40.5,33.5 24,43 7.5,33.5 7.5,14.5" fill="#1d150f" stroke={color} strokeOpacity=".62" strokeWidth="1.8" />
          <polygon points="24,11 35.3,17.5 35.3,30.5 24,37 12.7,30.5 12.7,17.5" fill="#2e2014" />
          <rect x="18.8" y="5" width="10.4" height="23" rx="3.8" fill="#a5622f" stroke="rgba(20,8,2,.55)" />
          <rect x="17" y="2.5" width="14" height="7" rx="2.6" fill="#ffb066" stroke="rgba(20,8,2,.5)" />
          <rect x="21.8" y="4.6" width="4.4" height="3" rx="1.1" fill="#2a1608" />
          <circle cx="24" cy="27.5" r="6.6" fill="#3b2818" stroke={color} strokeWidth="1.6" />
          <circle cx="24" cy="27.5" r="2.6" fill="#ffd08a" />
        </>
      )}
    </svg>
  );
}

export default function App() {
  const engineRef = useRef(null);
  if (!engineRef.current) engineRef.current = new TowerDefenseEngine();
  const engine = engineRef.current;

  const [hud, setHud] = useState(() => engine.getSnapshot());
  const hudKeyRef = useRef('');

  const handleHud = (next) => {
    const key = JSON.stringify(next);
    if (key === hudKeyRef.current) return;
    hudKeyRef.current = key;
    setHud(next);
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const active = document.activeElement;
      const tag = active?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (event.key === '1' || event.key === '2' || event.key === '3') {
        event.preventDefault();
        engineRef.current.setBuildType(TOWER_ORDER[Number(event.key) - 1]);
      } else if (event.key === 'Escape') {
        engineRef.current.cancelSelection();
      } else if (event.key === 'p' || event.key === 'P') {
        engineRef.current.togglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const restart = () => {
    engine.restart();
    handleHud(engine.getSnapshot());
  };

  const isEnded = hud.phase === 'lost' || hud.phase === 'won';
  const waveIndex = Math.min(hud.wave, hud.totalWaves);
  const waveDef = getWaveDef(waveIndex);
  const composition = getWaveComposition(waveIndex);
  const waveSize = getWaveSize(waveIndex);

  const statusText =
    hud.phase === 'ready'
      ? '다음 웨이브 대기'
      : hud.phase === 'wave'
        ? hud.paused
          ? '일시정지됨'
          : '웨이브 진행 중'
        : hud.phase === 'won'
          ? '방어 성공'
          : '방어 실패';

  const statusDetail =
    hud.phase === 'ready'
      ? `웨이브 ${hud.wave} · ${waveDef.title} · ${waveSize}기`
      : hud.phase === 'wave'
        ? `남은 적 ${hud.enemiesLeft} / ${hud.waveTotal}`
        : hud.phase === 'won'
          ? '모든 웨이브를 막아냈습니다'
          : `웨이브 ${hud.wave}에서 방어선이 무너졌습니다`;

  const phaseChip =
    hud.phase === 'ready'
      ? '대기'
      : hud.phase === 'wave'
        ? hud.paused
          ? '일시정지'
          : '진행 중'
        : hud.phase === 'won'
          ? '성공'
          : '실패';

  const startLabel =
    hud.phase === 'ready'
      ? `웨이브 ${hud.wave} 시작`
      : hud.phase === 'wave'
        ? hud.paused
          ? '일시정지 중'
          : '웨이브 진행 중'
        : hud.phase === 'won'
          ? '방어 성공'
          : '방어 실패';

  return (
    <div className="app">
      <div className="bg-glow bg-glow--one" aria-hidden="true" />
      <div className="bg-glow bg-glow--two" aria-hidden="true" />

      <header className="topbar">
        <div className="brand">
          <span className="brand-emblem" aria-hidden="true">
            <svg viewBox="0 0 40 40">
              <polygon points="20,3 35,11.5 35,28.5 20,37 5,28.5 5,11.5" fill="#0b1c2b" stroke="#4fe3d0" strokeOpacity=".55" strokeWidth="1.5" />
              <circle cx="20" cy="20" r="6.2" fill="#143449" stroke="#4fe3d0" strokeWidth="1.6" />
              <path d="M20 5v10M20 25v10" stroke="#4fe3d0" strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="20" cy="20" r="2.2" fill="#4fe3d0" />
            </svg>
          </span>
          <div className="brand-text">
            <span className="brand-kicker">NIGHTWATCH PROTOCOL · SECTOR 07</span>
            <h1>
              NEON LINE <em>Tower Defense</em>
            </h1>
          </div>
        </div>

        <div className="topbar-right">
          <span className="topbar-pill">
            <span className="live-dot" aria-hidden="true" />
            SYSTEM ONLINE
          </span>
          <span className="topbar-pill topbar-pill--ghost">10 WAVES · 3 TOWERS</span>
        </div>
      </header>

      <main className="layout">
        <section className="stage-column" aria-label="전장">
          <div className="hud-grid">
            <div className="hud-card hud-card--gold">
              <span className="hud-icon">
                <CoinIcon />
              </span>
              <div className="hud-body">
                <span className="hud-label">
                  골드 <small>GOLD</small>
                </span>
                <strong className="hud-value">{hud.gold.toLocaleString()}</strong>
                <span className="hud-sub">건설 · 강화 재화</span>
              </div>
            </div>

            <div className="hud-card hud-card--lives">
              <span className="hud-icon">
                <HeartIcon />
              </span>
              <div className="hud-body">
                <span className="hud-label">
                  생명 <small>LIVES</small>
                </span>
                <strong className="hud-value">
                  {hud.lives}
                  <span className="hud-value-sub"> / {hud.maxLives}</span>
                </strong>
                <span className="hud-sub">코어 내구도</span>
              </div>
            </div>

            <div className="hud-card hud-card--wave">
              <span className="hud-icon">
                <WaveIcon />
              </span>
              <div className="hud-body">
                <span className="hud-label">
                  웨이브 <small>WAVE</small>
                </span>
                <strong className="hud-value">
                  {String(waveIndex).padStart(2, '0')}
                  <span className="hud-value-sub"> / {hud.totalWaves}</span>
                </strong>
                <span className="hud-sub">{hud.phase === 'wave' ? `남은 적 ${hud.enemiesLeft}기` : waveDef.title}</span>
              </div>
              <div className="hud-progress" aria-hidden="true">
                <span style={{ width: `${Math.round(hud.progress * 100)}%` }} />
              </div>
            </div>

            <div className="hud-card hud-card--score">
              <span className="hud-icon">
                <ScoreIcon />
              </span>
              <div className="hud-body">
                <span className="hud-label">
                  점수 <small>SCORE</small>
                </span>
                <strong className="hud-value">{hud.score.toLocaleString()}</strong>
                <span className="hud-sub">격퇴 {hud.kills}기</span>
              </div>
            </div>
          </div>

          <div className="stage-frame">
            <GameCanvas engine={engine} onHud={handleHud} buildType={hud.buildType} />

            {hud.message && !(hud.paused && hud.phase === 'wave') && (
              <div className="canvas-banner" key={hud.message}>
                {hud.message}
              </div>
            )}

            {hud.paused && hud.phase === 'wave' && (
              <div className="pause-tag">
                <span aria-hidden="true" /> PAUSED
              </div>
            )}

            {hud.phase === 'ready' && (
              <div className="canvas-tip">
                <span className="tip-dot" aria-hidden="true" />
                타워를 배치한 뒤 <b>웨이브 시작</b>을 누르세요
              </div>
            )}

            <div className="canvas-help">좌클릭 설치 · 타워 클릭으로 선택 · 우클릭 취소</div>

            {isEnded && (
              <div className={`result-overlay result-overlay--${hud.phase}`} role="dialog" aria-modal="true" aria-labelledby="result-title">
                <div className="result-card">
                  <p className="result-kicker">{hud.phase === 'won' ? 'SECTOR SECURED' : 'SIGNAL LOST'}</p>
                  <h2 id="result-title">{hud.phase === 'won' ? '방어 성공!' : '기지가 함락되었습니다'}</h2>
                  <p className="result-desc">
                    {hud.phase === 'won'
                      ? `${hud.totalWaves}개의 웨이브를 모두 막아냈습니다. 야간 방어선이 완성되었습니다.`
                      : `웨이브 ${hud.wave}에서 방어선이 무너졌습니다. 타워 조합을 바꿔 다시 도전해보세요.`}
                  </p>
                  <div className="result-stats">
                    <div>
                      <span>최종 점수</span>
                      <strong>{hud.score.toLocaleString()}</strong>
                    </div>
                    <div>
                      <span>도달 웨이브</span>
                      <strong>
                        {hud.wave} / {hud.totalWaves}
                      </strong>
                    </div>
                    <div>
                      <span>격퇴한 적</span>
                      <strong>{hud.kills}기</strong>
                    </div>
                  </div>
                  <button type="button" className="btn btn-primary result-btn" onClick={restart}>
                    다시 시작 <span aria-hidden="true">↻</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="control-bar">
            <div className="control-status">
              <span className={`status-dot status-dot--${hud.phase}${hud.paused ? ' is-paused' : ''}`} aria-hidden="true" />
              <div>
                <strong>{statusText}</strong>
                <small>{statusDetail}</small>
              </div>
            </div>

            <div className="control-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => engine.togglePause()}
                disabled={hud.phase !== 'wave'}
                title="일시정지 (P)"
              >
                {hud.paused ? '계속하기' : '일시정지'}
              </button>

              <div className="speed-group" role="group" aria-label="게임 속도">
                {[1, 2].map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    className={`speed-btn${hud.speed === speed ? ' is-active' : ''}`}
                    onClick={() => engine.setSpeed(speed)}
                    aria-pressed={hud.speed === speed}
                    title={`${speed}배속`}
                  >
                    {speed}×
                  </button>
                ))}
              </div>

              <button type="button" className="btn btn-icon" onClick={restart} title="다시 시작" aria-label="다시 시작">
                ↻
              </button>
            </div>
          </div>
        </section>

        <aside className="sidebar" aria-label="지휘 패널">
          <section className="panel">
            <div className="panel-head">
              <span className="panel-index">01</span>
              <div>
                <h2>방어 타워</h2>
                <p>BUILD DECK · 배치할 타워를 선택하세요</p>
              </div>
            </div>

            <div className="build-list">
              {TOWER_ORDER.map((type) => {
                const def = TOWER_TYPES[type];
                const selected = hud.buildType === type;
                const poor = hud.gold < def.cost;
                return (
                  <button
                    key={type}
                    type="button"
                    className={`build-card${selected ? ' is-selected' : ''}`}
                    style={{ '--tower-color': def.color }}
                    onClick={() => engine.setBuildType(type)}
                    disabled={poor || isEnded}
                    aria-pressed={selected}
                    title={poor ? '골드가 부족합니다' : def.desc}
                  >
                    <span className="tower-glyph">
                      <TowerGlyph type={type} />
                    </span>
                    <span className="build-info">
                      <span className="build-role">{def.role}</span>
                      <strong>{def.name}</strong>
                      <small>{def.en}</small>
                    </span>
                    <span className="build-cost">
                      <b>{def.cost}</b>
                      <small>GOLD</small>
                    </span>
                    <span className="build-key" aria-hidden="true">
                      {def.hotkey}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="build-foot">
              선택 후 전장의 빈 타일을 클릭하세요 · 단축키 <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> · 취소 <kbd>Esc</kbd>
            </p>
          </section>

          <section className="panel wave-panel">
            <div className="panel-head">
              <span className="panel-index">02</span>
              <div>
                <h2>웨이브 관제</h2>
                <p>WAVE CONTROL</p>
              </div>
              <span className={`phase-chip phase-chip--${hud.phase}${hud.paused ? ' is-paused' : ''}`}>{phaseChip}</span>
            </div>

            <div className="wave-hero">
              <div>
                <span className="wave-kicker">CURRENT WAVE</span>
                <div className="wave-number">
                  {String(waveIndex).padStart(2, '0')}
                  <span> / {hud.totalWaves}</span>
                </div>
              </div>
              <div className="wave-title">
                <strong>{waveDef.title}</strong>
                <small>{hud.phase === 'wave' ? `남은 적 ${hud.enemiesLeft}기` : `총 ${waveSize}기 출현`}</small>
              </div>
            </div>

            <div className="wave-progress" aria-hidden="true">
              <span style={{ width: `${Math.round(hud.progress * 100)}%` }} />
            </div>

            <div className="wave-comp">
              {composition.map((item) => (
                <span className="comp-chip" key={item.id} style={{ '--enemy-color': item.color }}>
                  <i aria-hidden="true" />
                  {item.name} <b>×{item.count}</b>
                </span>
              ))}
            </div>

            <button type="button" className="btn btn-primary wave-start" onClick={() => engine.startWave()} disabled={hud.phase !== 'ready'}>
              {startLabel}
              {hud.phase === 'ready' && <span aria-hidden="true">→</span>}
            </button>
          </section>

          <section className="panel inspect-panel">
            <div className="panel-head">
              <span className="panel-index">03</span>
              <div>
                <h2>타워 분석</h2>
                <p>INSPECTOR</p>
              </div>
            </div>

            {hud.selectedTower ? (
              <div className="inspect-body" style={{ '--tower-color': hud.selectedTower.color }}>
                <div className="inspect-head">
                  <span className="inspect-glyph">
                    <TowerGlyph type={hud.selectedTower.type} />
                  </span>
                  <div className="inspect-name">
                    <span className="inspect-role">
                      {hud.selectedTower.role} · {hud.selectedTower.en}
                    </span>
                    <strong>{hud.selectedTower.name}</strong>
                  </div>
                  <span className="inspect-level">
                    Lv.{hud.selectedTower.level}
                    <small> / {hud.selectedTower.maxLevel}</small>
                  </span>
                </div>

                <div className="level-pips" aria-hidden="true">
                  {Array.from({ length: MAX_TOWER_LEVEL }, (_, index) => (
                    <span key={index} className={index < hud.selectedTower.level ? 'is-on' : ''} />
                  ))}
                </div>

                <dl className="stat-grid">
                  <div>
                    <dt>공격력</dt>
                    <dd>{hud.selectedTower.damage}</dd>
                  </div>
                  <div>
                    <dt>사거리</dt>
                    <dd>{hud.selectedTower.range}</dd>
                  </div>
                  <div>
                    <dt>공격 속도</dt>
                    <dd>
                      {hud.selectedTower.fireRate.toFixed(2)}
                      <small>/s</small>
                    </dd>
                  </div>
                  {hud.selectedTower.type === 'cannon' ? (
                    <div>
                      <dt>폭발 반경</dt>
                      <dd>{hud.selectedTower.splash}</dd>
                    </div>
                  ) : (
                    <div>
                      <dt>격퇴 수</dt>
                      <dd>{hud.selectedTower.kills}</dd>
                    </div>
                  )}
                </dl>

                <div className="inspect-actions">
                  <button
                    type="button"
                    className="btn btn-upgrade"
                    onClick={() => engine.upgradeSelected()}
                    disabled={isEnded || hud.selectedTower.isMax || hud.gold < hud.selectedTower.upgradeCost}
                  >
                    {hud.selectedTower.isMax ? (
                      '최대 레벨'
                    ) : (
                      <>
                        강화 <span className="btn-cost">−{hud.selectedTower.upgradeCost} G</span>
                      </>
                    )}
                  </button>
                  <button type="button" className="btn btn-sell" onClick={() => engine.sellSelected()} disabled={isEnded}>
                    판매 <span className="btn-cost">+{hud.selectedTower.sellValue} G</span>
                  </button>
                </div>

                {!hud.selectedTower.isMax && hud.gold < hud.selectedTower.upgradeCost && (
                  <p className="inspect-warn">강화에 필요한 골드가 부족합니다.</p>
                )}
              </div>
            ) : (
              <div className="tips">
                <div className="tips-banner">
                  <span aria-hidden="true">◎</span>
                  <p>
                    전장의 타워를 클릭하면 <b>강화</b>하거나 <b>판매</b>할 수 있습니다.
                  </p>
                </div>
                <ul>
                  <li>
                    적이 <b>CORE</b>에 도달하면 생명이 줄어듭니다.
                  </li>
                  <li>
                    웨이브를 막아내면 <b>클리어 보너스 골드</b>를 받습니다.
                  </li>
                  <li>
                    타워는 경로가 아닌 <b>빈 타일</b>에만 설치할 수 있습니다.
                  </li>
                </ul>
                <div className="legend">
                  <span className="legend-title">ENEMY INTEL</span>
                  <div className="legend-list">
                    {ENEMY_ORDER.map((id) => {
                      const enemy = ENEMY_TYPES[id];
                      return (
                        <span className="legend-item" key={id}>
                          <i style={{ background: enemy.color }} aria-hidden="true" />
                          {enemy.name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>
        </aside>
      </main>

      <footer className="site-footer">
        <span>NEON LINE // TOWER DEFENSE</span>
        <span>Canvas 2D · React · Vite — 모든 전투는 브라우저에서 실행됩니다</span>
      </footer>
    </div>
  );
}
