import { useEffect, useRef } from 'react';
import { WIDTH, HEIGHT } from '../game/config.js';

export default function GameCanvas({ engine, onHud, buildType }) {
  const canvasRef = useRef(null);
  const onHudRef = useRef(onHud);
  onHudRef.current = onHud;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    let dpr = 1;
    let raf = 0;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(WIDTH * dpr);
      canvas.height = Math.round(HEIGHT * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      engine.update(dt);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      engine.render(ctx);
      onHudRef.current(engine.getSnapshot());

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [engine]);

  const getPoint = (event) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
    };
  };

  return (
    <canvas
      ref={canvasRef}
      className={`game-canvas${buildType ? ' is-building' : ''}`}
      role="application"
      aria-label="타워 디펜스 전장. 타워를 선택한 뒤 빈 타일을 클릭해 설치하고 웨이브를 막아내세요."
      onPointerMove={(event) => {
        const point = getPoint(event);
        engine.setHover(point.x, point.y);
      }}
      onPointerLeave={() => engine.setHover(-1, -1)}
      onClick={(event) => {
        const point = getPoint(event);
        engine.setHover(point.x, point.y);
        engine.handleClick(point.x, point.y);
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        engine.setBuildType(null);
      }}
    />
  );
}
