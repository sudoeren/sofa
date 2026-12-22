import { expect, it } from "vitest";
import { decide, serverOrigin } from "./address.js";

it("reads server addresses the way people type them", () => {
  expect(serverOrigin(" sofa.example.com ")).toBe("https://sofa.example.com");
  expect(serverOrigin("https://sofa.example.com/s/abc")).toBe("https://sofa.example.com");
  expect(serverOrigin("localhost:8787")).toBe("http://localhost:8787");
  expect(serverOrigin("192.168.1.20:8787")).toBe("http://192.168.1.20:8787");
  for (const bad of [
    "",
    "http://sofa.example.com",
    "file:///etc/passwd",
    "javascript://x",
    "a b",
  ]) {
    expect(serverOrigin(bad), bad).toBeNull();
  }
});

it("keeps the server in the window and sends everything else to the browser", () => {
  const server = "https://sofa.example.com";
  expect(decide(`${server}/s/abc`, server)).toBe("here");
  expect(decide(`${server}/api/files/abc?t=x`, server)).toBe("download");
  expect(decide("https://github.com/sudoeren/sofa", server)).toBe("browser");
  expect(decide("https://sofa.example.com.evil.test/", server)).toBe("browser");
  expect(decide("mailto:a@example.com", server)).toBe("browser");
  for (const bad of ["file:///etc/passwd", "javascript:alert(1)", "smb://host/x", "nonsense"]) {
    expect(decide(bad, server), bad).toBe("block");
  }
});
