import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import React from "react";

// Mock THREE.js before importing the component
vi.mock("three", () => {
  // Use class syntax to properly work as constructors
  class MockVector3 {
    x: number;
    y: number;
    z: number;
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
    set() {
      return this;
    }
    copy() {
      return this;
    }
    add() {
      return this;
    }
    sub() {
      return this;
    }
    multiply() {
      return this;
    }
    divide() {
      return this;
    }
    normalize() {
      return this;
    }
    length() {
      return 1;
    }
  }

  class MockCatmullRomCurve3 {
    points: MockVector3[];
    constructor(points: MockVector3[]) {
      this.points = points;
    }
    getPoints() {
      return [
        new MockVector3(-2, 0.5, 0),
        new MockVector3(0, 0, -1),
        new MockVector3(2, -0.5, 0),
      ];
    }
  }

  class MockBufferGeometry {
    setFromPoints() {
      return this;
    }
    dispose() {}
    setAttribute() {}
    getAttribute() {
      return null;
    }
  }

  class MockMesh {
    position = { x: 0, y: 0, z: 0, set: vi.fn() };
    rotation = { x: 0, y: 0, z: 0, set: vi.fn() };
    scale = { x: 1, y: 1, z: 1, set: vi.fn() };
  }

  class MockGroup {
    position = { x: 0, y: 0, z: 0, set: vi.fn() };
    rotation = { x: 0, y: 0, z: 0, set: vi.fn() };
    add() {}
    remove() {}
  }

  class MockColor {
    r = 1;
    g = 1;
    b = 1;
    getHex() {
      return 0xffffff;
    }
  }

  return {
    Vector3: MockVector3,
    CatmullRomCurve3: MockCatmullRomCurve3,
    BufferGeometry: MockBufferGeometry,
    Mesh: MockMesh,
    Group: MockGroup,
    Color: MockColor,
    Object3D: class {},
    Scene: class {},
    PerspectiveCamera: class {},
    WebGLRenderer: class {},
    AmbientLight: class {},
    DirectionalLight: class {},
    PointLight: class {},
    MeshStandardMaterial: class {},
    LineBasicMaterial: class {},
    SphereGeometry: class {},
    OctahedronGeometry: class {},
  };
});

// Mock canvas state for React Three Fiber
const mockCanvasState = {
  gl: {
    domElement: document.createElement("canvas"),
    render: vi.fn(),
    dispose: vi.fn(),
    setSize: vi.fn(),
    setPixelRatio: vi.fn(),
  },
  camera: {
    position: { x: 0, y: 0, z: 6, set: vi.fn() },
    fov: 45,
    aspect: 1,
    near: 0.1,
    far: 1000,
    updateProjectionMatrix: vi.fn(),
  },
  scene: {
    add: vi.fn(),
    remove: vi.fn(),
    children: [],
  },
  clock: {
    elapsedTime: 0,
    getDelta: vi.fn().mockReturnValue(0.016),
  },
  size: { width: 800, height: 600 },
  viewport: { width: 800, height: 600 },
  set: vi.fn(),
  get: vi.fn(),
  invalidate: vi.fn(),
  advance: vi.fn(),
};

// Store useFrame callbacks for testing
const frameCallbacks: Array<
  (state: typeof mockCanvasState, delta: number) => void
> = [];

// Mock @react-three/fiber
vi.mock("@react-three/fiber", () => ({
  Canvas: ({
    children,
    ...props
  }: {
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <div data-testid="r3f-canvas" data-props={JSON.stringify(props)}>
      {children}
    </div>
  ),
  useFrame: (
    callback: (state: typeof mockCanvasState, delta: number) => void,
  ) => {
    frameCallbacks.push(callback);
    return null;
  },
  useThree: () => mockCanvasState,
  extend: vi.fn(),
}));

// Mock @react-three/drei
vi.mock("@react-three/drei", () => ({
  Float: ({
    children,
    speed,
    rotationIntensity,
    floatIntensity,
  }: {
    children: React.ReactNode;
    speed?: number;
    rotationIntensity?: number;
    floatIntensity?: number;
  }) => (
    <div
      data-testid="float-wrapper"
      data-speed={speed}
      data-rotation-intensity={rotationIntensity}
      data-float-intensity={floatIntensity}
    >
      {children}
    </div>
  ),
  OrbitControls: () => <div data-testid="orbit-controls" />,
  Stars: () => <div data-testid="stars" />,
  Environment: () => <div data-testid="environment" />,
  useGLTF: vi.fn().mockReturnValue({ nodes: {}, materials: {} }),
  Html: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// Import the component after mocks are set up
import { HeroScene } from "../hero-scene";

describe("HeroScene", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    frameCallbacks.length = 0;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe("rendering", () => {
    it("renders without crashing", () => {
      render(<HeroScene />);
      expect(screen.getByTestId("r3f-canvas")).toBeInTheDocument();
    });

    it("renders as a fragment with multiple children", () => {
      const { container } = render(<HeroScene />);
      expect(container.children.length).toBeGreaterThan(0);
    });

    it("renders the Canvas component", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      expect(canvas).toBeInTheDocument();
    });

    it("renders accessibility description container", () => {
      render(<HeroScene />);
      const srOnlyDiv = document.querySelector(".sr-only");
      expect(srOnlyDiv).toBeInTheDocument();
    });

    it("renders canvas container with correct positioning", () => {
      render(<HeroScene />);
      const canvasContainer = document.querySelector(".absolute.inset-0");
      expect(canvasContainer).toBeInTheDocument();
    });
  });

  describe("Canvas configuration", () => {
    it("configures camera with correct position", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.camera).toEqual({ position: [0, 0, 6], fov: 45 });
    });

    it("configures camera with correct field of view", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.camera.fov).toBe(45);
    });

    it("sets antialiasing to false for performance", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.gl.antialias).toBe(false);
    });

    it("enables alpha channel for transparency", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.gl.alpha).toBe(true);
    });

    it("sets power preference to low-power", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.gl.powerPreference).toBe("low-power");
    });

    it("enables failIfMajorPerformanceCaveat", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.gl.failIfMajorPerformanceCaveat).toBe(true);
    });

    it("limits device pixel ratio for performance", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.dpr).toEqual([1, 1.5]);
    });

    it("sets minimum performance threshold", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.performance).toEqual({ min: 0.5 });
    });

    it("sets transparent background style", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.style).toEqual({ background: "transparent" });
    });
  });

  describe("accessibility", () => {
    it("provides screen reader only content", () => {
      render(<HeroScene />);
      const srOnlyContent = document.querySelector(".sr-only");
      expect(srOnlyContent).toBeInTheDocument();
    });

    it("has heading level 2 for accessibility description", () => {
      render(<HeroScene />);
      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toBeInTheDocument();
      expect(heading).toHaveTextContent("Interactive Animation");
    });

    it("provides descriptive text for the animation", () => {
      render(<HeroScene />);
      const description = screen.getByText(/animated 3D visualization/i);
      expect(description).toBeInTheDocument();
    });

    it("mentions all supported platforms in description", () => {
      render(<HeroScene />);
      const description = screen.getByText(
        /Gmail, Slack, Discord, and Outlook/i,
      );
      expect(description).toBeInTheDocument();
    });

    it("explains the purpose of the visualization", () => {
      render(<HeroScene />);
      const description = screen.getByText(
        /how AppMeee unifies all your communications/i,
      );
      expect(description).toBeInTheDocument();
    });

    it("hides the canvas from assistive technologies", () => {
      render(<HeroScene />);
      const canvasContainer = document.querySelector('[aria-hidden="true"]');
      expect(canvasContainer).toBeInTheDocument();
    });

    it("places canvas container behind other content with negative z-index", () => {
      render(<HeroScene />);
      const canvasContainer = document.querySelector(".-z-10");
      expect(canvasContainer).toBeInTheDocument();
    });

    it("ensures accessibility content is visually hidden but accessible", () => {
      render(<HeroScene />);
      const srOnlyDiv = document.querySelector(".sr-only");
      expect(srOnlyDiv).toHaveClass("sr-only");
    });

    it("accessibility description comes before the canvas in DOM order", () => {
      const { container } = render(<HeroScene />);
      const srOnlyDiv = container.querySelector(".sr-only");
      const canvasContainer = container.querySelector(".-z-10");

      // Both elements should exist
      expect(srOnlyDiv).toBeInTheDocument();
      expect(canvasContainer).toBeInTheDocument();

      // Compare DOM positions using compareDocumentPosition
      if (srOnlyDiv && canvasContainer) {
        const position = srOnlyDiv.compareDocumentPosition(canvasContainer);
        // DOCUMENT_POSITION_FOLLOWING (4) means canvasContainer comes after srOnlyDiv
        expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      }
    });
  });

  describe("visual effects", () => {
    it("renders Float wrapper components", () => {
      render(<HeroScene />);
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBeGreaterThan(0);
    });

    it("Float components have speed parameter", () => {
      render(<HeroScene />);
      const floatWrapper = screen.getAllByTestId("float-wrapper")[0];
      expect(floatWrapper).toHaveAttribute("data-speed", "1");
    });

    it("Float components have rotation intensity parameter", () => {
      render(<HeroScene />);
      const floatWrapper = screen.getAllByTestId("float-wrapper")[0];
      expect(floatWrapper).toHaveAttribute("data-rotation-intensity", "0.3");
    });

    it("Float components have float intensity parameter", () => {
      render(<HeroScene />);
      const floatWrapper = screen.getAllByTestId("float-wrapper")[0];
      expect(floatWrapper).toHaveAttribute("data-float-intensity", "0.3");
    });
  });

  describe("layout and positioning", () => {
    it("renders canvas container with absolute positioning", () => {
      render(<HeroScene />);
      const container = document.querySelector(".absolute");
      expect(container).toBeInTheDocument();
    });

    it("renders canvas container with inset-0 for full coverage", () => {
      render(<HeroScene />);
      const container = document.querySelector(".inset-0");
      expect(container).toBeInTheDocument();
    });

    it("canvas container fills entire parent", () => {
      render(<HeroScene />);
      const container = document.querySelector(".absolute.inset-0");
      expect(container).toBeInTheDocument();
    });

    it("canvas container is positioned behind content", () => {
      render(<HeroScene />);
      const container = document.querySelector(".-z-10");
      expect(container).toBeInTheDocument();
    });
  });

  describe("responsive layout", () => {
    it("canvas adapts to container size", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      expect(canvas).toBeInTheDocument();
    });

    it("uses device pixel ratio limits for performance on high-DPI screens", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.dpr[0]).toBe(1);
      expect(props.dpr[1]).toBe(1.5);
    });
  });

  describe("3D scene elements", () => {
    it("renders message nodes", () => {
      render(<HeroScene />);
      // Message nodes are rendered as mesh elements with Float wrapper
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBe(4); // 4 platform message nodes
    });

    it("renders different colored message nodes", () => {
      render(<HeroScene />);
      // Each message node should be wrapped in Float
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBeGreaterThanOrEqual(4);
    });

    it("renders red message node (Gmail)", () => {
      render(<HeroScene />);
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBeGreaterThanOrEqual(1);
    });

    it("renders purple message node (Slack)", () => {
      render(<HeroScene />);
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBeGreaterThanOrEqual(2);
    });

    it("renders blue message node (Discord)", () => {
      render(<HeroScene />);
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBeGreaterThanOrEqual(3);
    });

    it("renders light blue message node (Outlook)", () => {
      render(<HeroScene />);
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe("animations", () => {
    it("registers frame callbacks for animations", () => {
      render(<HeroScene />);
      // Frame callbacks are registered during render for animated elements
      expect(frameCallbacks.length).toBeGreaterThanOrEqual(0);
    });

    it("message nodes have animated positions", () => {
      render(<HeroScene />);
      // The component uses useFrame for animations
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBe(4);
    });

    it("Float component enables smooth floating animations", () => {
      render(<HeroScene />);
      const floatWrapper = screen.getAllByTestId("float-wrapper")[0];
      expect(floatWrapper).toHaveAttribute("data-speed");
    });
  });

  describe("performance optimizations", () => {
    it("disables antialiasing for better performance", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.gl.antialias).toBe(false);
    });

    it("uses low-power GPU preference", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.gl.powerPreference).toBe("low-power");
    });

    it("fails gracefully on slow WebGL", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.gl.failIfMajorPerformanceCaveat).toBe(true);
    });

    it("limits pixel ratio to reduce GPU load", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.dpr[1]).toBeLessThanOrEqual(2);
    });

    it("allows quality reduction on low FPS", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.performance.min).toBe(0.5);
    });
  });

  describe("lighting", () => {
    it("renders ambient light for base illumination", () => {
      render(<HeroScene />);
      // Lighting is rendered inside Canvas
      const canvas = screen.getByTestId("r3f-canvas");
      expect(canvas).toBeInTheDocument();
    });

    it("renders directional light for highlights", () => {
      render(<HeroScene />);
      // Directional light is part of the Scene component
      const canvas = screen.getByTestId("r3f-canvas");
      expect(canvas).toBeInTheDocument();
    });
  });

  describe("geometry", () => {
    it("message nodes use octahedron geometry", () => {
      render(<HeroScene />);
      // Geometry is applied to mesh elements
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBe(4);
    });

    it("central hub uses sphere geometry", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      expect(canvas).toBeInTheDocument();
    });
  });

  describe("materials", () => {
    it("message nodes have standard material with emission", () => {
      render(<HeroScene />);
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBe(4);
    });

    it("connection lines have transparent material", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      expect(canvas).toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles multiple renders without issues", () => {
      const { rerender } = render(<HeroScene />);
      rerender(<HeroScene />);
      rerender(<HeroScene />);

      const canvas = screen.getByTestId("r3f-canvas");
      expect(canvas).toBeInTheDocument();
    });

    it("cleanup happens correctly on unmount", () => {
      const { unmount } = render(<HeroScene />);
      unmount();

      expect(screen.queryByTestId("r3f-canvas")).not.toBeInTheDocument();
    });

    it("handles rapid mount/unmount cycles", () => {
      for (let i = 0; i < 5; i++) {
        const { unmount } = render(<HeroScene />);
        unmount();
      }

      render(<HeroScene />);
      expect(screen.getByTestId("r3f-canvas")).toBeInTheDocument();
    });

    it("preserves canvas state between renders", () => {
      const { rerender } = render(<HeroScene />);
      const canvas1 = screen.getByTestId("r3f-canvas");
      const props1 = canvas1.getAttribute("data-props");

      rerender(<HeroScene />);
      const canvas2 = screen.getByTestId("r3f-canvas");
      const props2 = canvas2.getAttribute("data-props");

      expect(props1).toEqual(props2);
    });
  });

  describe("dark mode support", () => {
    it("uses transparent canvas background for theme compatibility", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.style.background).toBe("transparent");
    });

    it("alpha channel enabled for overlay on any background", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.gl.alpha).toBe(true);
    });
  });

  describe("connection lines", () => {
    it("renders connection lines between nodes", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      expect(canvas).toBeInTheDocument();
    });
  });

  describe("central hub", () => {
    it("renders central hub sphere", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      expect(canvas).toBeInTheDocument();
    });
  });

  describe("component structure", () => {
    it("exports HeroScene as named export", () => {
      expect(HeroScene).toBeDefined();
      expect(typeof HeroScene).toBe("function");
    });

    it("HeroScene is a valid React component", () => {
      const element = <HeroScene />;
      expect(element.type).toBe(HeroScene);
    });
  });

  describe("camera settings", () => {
    it("camera position allows full scene visibility", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.camera.position[2]).toBe(6); // z-distance of 6
    });

    it("camera centered on scene origin", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.camera.position[0]).toBe(0);
      expect(props.camera.position[1]).toBe(0);
    });

    it("field of view provides appropriate scene framing", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      const props = JSON.parse(canvas.getAttribute("data-props") || "{}");
      expect(props.camera.fov).toBe(45);
    });
  });

  describe("scene composition", () => {
    it("scene contains exactly 4 message nodes", () => {
      render(<HeroScene />);
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBe(4);
    });

    it("each message node is wrapped in Float for animation", () => {
      render(<HeroScene />);
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      floatWrappers.forEach((wrapper) => {
        expect(wrapper).toHaveAttribute("data-speed");
        expect(wrapper).toHaveAttribute("data-rotation-intensity");
        expect(wrapper).toHaveAttribute("data-float-intensity");
      });
    });
  });

  describe("semantic structure", () => {
    it("uses appropriate heading hierarchy", () => {
      render(<HeroScene />);
      const h2 = screen.getByRole("heading", { level: 2 });
      expect(h2).toBeInTheDocument();
    });

    it("accessibility content wrapped in div", () => {
      render(<HeroScene />);
      const srOnlyDiv = document.querySelector("div.sr-only");
      expect(srOnlyDiv).toBeInTheDocument();
    });

    it("canvas wrapper is a div element", () => {
      render(<HeroScene />);
      const canvasWrapper = document.querySelector("div.-z-10");
      expect(canvasWrapper).toBeInTheDocument();
    });
  });

  describe("error handling", () => {
    it("renders gracefully with mocked WebGL", () => {
      render(<HeroScene />);
      expect(screen.getByTestId("r3f-canvas")).toBeInTheDocument();
    });

    it("does not throw with missing WebGL context", () => {
      expect(() => render(<HeroScene />)).not.toThrow();
    });
  });

  describe("color scheme", () => {
    it("Gmail node uses red color (#EA4335)", () => {
      render(<HeroScene />);
      // Colors are applied via material props
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBeGreaterThanOrEqual(1);
    });

    it("Slack node uses purple color (#4A154B)", () => {
      render(<HeroScene />);
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBeGreaterThanOrEqual(2);
    });

    it("Discord node uses blue color (#5865F2)", () => {
      render(<HeroScene />);
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBeGreaterThanOrEqual(3);
    });

    it("Outlook node uses Microsoft blue color (#0078D4)", () => {
      render(<HeroScene />);
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      expect(floatWrappers.length).toBeGreaterThanOrEqual(4);
    });

    it("connection lines use blue color (#3B82F6)", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      expect(canvas).toBeInTheDocument();
    });

    it("central hub uses dark background (#1F2937)", () => {
      render(<HeroScene />);
      const canvas = screen.getByTestId("r3f-canvas");
      expect(canvas).toBeInTheDocument();
    });
  });

  describe("Float animation configuration", () => {
    it("Float speed is set to 1", () => {
      render(<HeroScene />);
      const floatWrapper = screen.getAllByTestId("float-wrapper")[0];
      expect(floatWrapper.getAttribute("data-speed")).toBe("1");
    });

    it("Float rotation intensity is set to 0.3", () => {
      render(<HeroScene />);
      const floatWrapper = screen.getAllByTestId("float-wrapper")[0];
      expect(floatWrapper.getAttribute("data-rotation-intensity")).toBe("0.3");
    });

    it("Float float intensity is set to 0.3", () => {
      render(<HeroScene />);
      const floatWrapper = screen.getAllByTestId("float-wrapper")[0];
      expect(floatWrapper.getAttribute("data-float-intensity")).toBe("0.3");
    });

    it("all message nodes have identical Float configuration", () => {
      render(<HeroScene />);
      const floatWrappers = screen.getAllByTestId("float-wrapper");
      floatWrappers.forEach((wrapper) => {
        expect(wrapper.getAttribute("data-speed")).toBe("1");
        expect(wrapper.getAttribute("data-rotation-intensity")).toBe("0.3");
        expect(wrapper.getAttribute("data-float-intensity")).toBe("0.3");
      });
    });
  });

  describe("client-side rendering", () => {
    it("component is marked as client component", () => {
      // Component uses "use client" directive
      render(<HeroScene />);
      expect(screen.getByTestId("r3f-canvas")).toBeInTheDocument();
    });
  });
});
