import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, NeutralToneMapping, PMREMGenerator, Scene, WebGLRenderer } from "three";

/** Renderer with a transparent background: the page colour shows behind the rackets. */
export function createRenderer(canvas: HTMLCanvasElement): WebGLRenderer {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // above 2 it costs a lot and shows nothing
  renderer.toneMapping = NeutralToneMapping; // keeps the colours of the club (lime, blue) as they are
  return renderer;
}

/**
 * Photo-studio lighting: a dark room with a few bright panels. The room is never displayed;
 * it is only what the varnish and the metal of the rackets reflect.
 */
export function addStudioLight(renderer: WebGLRenderer, scene: Scene): void {
  const room = new Scene();
  const box = new BoxGeometry(1, 1, 1);
  const walls = new Mesh(box, new MeshBasicMaterial({ color: "#1b1e27", side: BackSide }));
  walls.scale.setScalar(20);
  room.add(walls);

  const panel = (intensity: number, position: [number, number, number], size: [number, number, number], tint = "#ffffff") => {
    const light = new Mesh(box, new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(intensity) }));
    light.position.set(...position);
    light.scale.set(...size);
    room.add(light);
  };
  panel(9, [0, 9, 3], [9, 0.2, 5]); // above
  panel(7, [-9, 2, 4], [0.2, 9, 3]); // left strip
  panel(5, [9, 0, 2], [0.2, 11, 2], "#dfe8ff"); // right strip, slightly cool
  panel(3, [-5, 5, 9], [4, 4, 0.2]); // soft light from the camera side, off centre
  panel(4, [4, -4, -9], [5, 3, 0.2]); // edge light from behind

  const generator = new PMREMGenerator(renderer);
  scene.environment = generator.fromScene(room, 0.03).texture;
  generator.dispose();
}
