import { useEffect, useRef, type RefObject } from "react";
import { Group, PerspectiveCamera, Scene, Vector3 } from "three";
import { createRacket, type RacketStyle } from "../../three/racketModel";
import { addStudioLight, createRenderer } from "../../three/studio";
import { smoothRange } from "../../utils/motion";

interface Props {
  progress: RefObject<number>; // 0..1, written by RacketStory while scrolling
  linesRef: RefObject<SVGSVGElement | null>; // one <line> per label
  partsRef: RefObject<HTMLUListElement | null>; // the labels, same order as the lines
}

const VIEW_HEIGHT = 7.4; // how many 3D units fit in the height of the screen
const FIELD_OF_VIEW = 28;
const SIDE_STYLES: RacketStyle[] = ["silver", "gold"];

/** The 3D scene: a racket that turns, comes apart, closes again and is joined by two others. */
export default function RacketCanvas({ progress, linesRef, partsRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const stage = canvas.parentElement as HTMLElement;
    const renderer = createRenderer(canvas);
    const scene = new Scene();
    addStudioLight(renderer, scene);
    const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 100);
    camera.position.z = VIEW_HEIGHT / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360);

    const main = createRacket("lime");
    const sides = SIDE_STYLES.map((style) => createRacket(style));
    // Each racket sits in a holder, moved up so that it turns around its own middle
    const holders = [main, ...sides].map((racket) => {
      const holder = new Group();
      racket.group.position.y = 0.72;
      holder.add(racket.group);
      scene.add(holder);
      return holder;
    });
    const [mainHolder, ...sideHolders] = holders;

    // Where each line touches the racket (same order as the labels)
    const anchors: [Group, Vector3][] = [
      [main.frontFace, new Vector3(-0.75, 1.5, 0.2)],
      [main.foam, new Vector3(0.15, -0.4, 0)],
      [main.frame, new Vector3(0.95, 1.75, 0)],
      [main.frame, new Vector3(0.1, -2.1, 0.1)],
    ];

    let width = 0;
    let height = 0;
    function resize() {
      width = stage.clientWidth;
      height = stage.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    function drawLines(opacity: number) {
      const lines = linesRef.current?.querySelectorAll("line");
      const labels = partsRef.current?.children;
      if (!lines || !labels) return;
      const origin = stage.getBoundingClientRect();
      anchors.forEach(([part, anchor], i) => {
        const point = part.localToWorld(anchor.clone()).project(camera);
        const label = labels[i].getBoundingClientRect();
        const onLeft = label.left - origin.left < width / 2;
        lines[i].setAttribute("x1", String((onLeft ? label.right : label.left) - origin.left));
        lines[i].setAttribute("y1", String(label.top - origin.top + 16));
        lines[i].setAttribute("x2", String((point.x * 0.5 + 0.5) * width));
        lines[i].setAttribute("y2", String((0.5 - point.y * 0.5) * height));
        lines[i].style.opacity = String(opacity);
      });
    }

    let shown = progress.current ?? 0; // follows the scroll with a slight delay: softer movement
    function draw(time: number) {
      shown += ((progress.current ?? 0) - shown) * 0.14;
      const viewWidth = VIEW_HEIGHT * camera.aspect;
      const narrow = width < 900;

      const enter = smoothRange(shown, 0, 0.2);
      const apart = smoothRange(shown, 0.24, 0.42) - smoothRange(shown, 0.62, 0.76); // 0 closed, 1 open
      const trio = smoothRange(shown, 0.76, 0.92);
      const float = Math.sin(time / 1400) * 0.05;

      main.frontFace.position.z = apart * 1.75;
      main.foam.position.z = apart * 0.7;
      main.frame.position.z = apart * -0.45;
      main.backFace.position.z = apart * -1.6;

      // Sizes: the open racket and the three rackets must fit in the width of the screen
      const openScale = Math.min(0.9, viewWidth / 5.4);
      const trioScale = Math.min(0.66, viewWidth / 9.4);
      const gap = Math.min(3.1, viewWidth / 3.05);
      const single = narrow ? 0.62 : 0.95;
      const scale = (single + (openScale - single) * smoothRange(shown, 0.2, 0.4)) * (1 - trio) + trioScale * trio;

      const introX = narrow ? 0 : viewWidth * 0.2;
      mainHolder.position.x = introX * (1 - smoothRange(shown, 0.2, 0.4));
      mainHolder.position.y = float + (narrow ? 0.75 : -0.38) + trio * (narrow ? -0.35 : 0.42);
      mainHolder.scale.setScalar(scale);
      mainHolder.rotation.set(
        apart * 0.16,
        -2.2 + enter * 1.75 - smoothRange(shown, 0.2, 0.42) * 0.5 + smoothRange(shown, 0.42, 0.62) * 0.2 + smoothRange(shown, 0.62, 0.84) * (Math.PI * 2 + 0.75),
        (1 - smoothRange(shown, 0.18, 0.4)) * -0.28,
      );

      sideHolders.forEach((holder, i) => {
        const side = i === 0 ? -1 : 1;
        holder.visible = trio > 0;
        holder.position.set(side * gap * trio, mainHolder.position.y - (narrow ? 0 : 0.12), -1.2 * (1 - trio));
        holder.scale.setScalar(trioScale * (0.6 + 0.4 * trio));
        holder.rotation.set(0, side * (2.4 * (1 - trio) - 0.32) + Math.sin(time / 1700 + i) * 0.05, side * -0.07 * trio);
      });

      renderer.render(scene, camera);
      if (!narrow) drawLines(smoothRange(apart, 0.7, 1));
    }

    // Draw only while the section is on screen: no work (and no battery) used elsewhere
    const visibility = new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry.isIntersecting ? draw : null));
    const sizes = new ResizeObserver(resize);
    resize();
    visibility.observe(stage);
    sizes.observe(stage);

    return () => {
      visibility.disconnect();
      sizes.disconnect();
      renderer.setAnimationLoop(null);
      renderer.dispose();
      // Browsers allow about 16 live 3D contexts: give this one back once the canvas has left the page
      // (in development, StrictMode runs this cleanup once while the canvas is still there)
      setTimeout(() => {
        if (!canvas.isConnected) renderer.forceContextLoss();
      });
    };
  }, [progress, linesRef, partsRef]);

  return <canvas ref={canvasRef} className="racket-canvas" aria-hidden="true"></canvas>;
}
