import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, renderHook, screen, waitFor } from "@testing-library/react";
import {
  siteDatabaseHeader,
  siteWithoutDatabase,
} from "@/lib/site/site-database-header";

const fetchMock = vi.fn();

const sessionAnswer = (status: number, headers: Record<string, string> = {}) =>
  new Response("null", {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const loadHook = async () =>
  (await import("../use-database-configured")).useDatabaseConfigured;

describe("useDatabaseConfigured", () => {
  beforeEach(() => {
    vi.resetModules();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts as not configured until the site answers", async () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => undefined));
    const useDatabaseConfigured = await loadHook();
    const { result } = renderHook(() => useDatabaseConfigured());
    expect(result.current).toBe(false);
  });

  it("asks the session endpoint", async () => {
    fetchMock.mockResolvedValue(sessionAnswer(200));
    const useDatabaseConfigured = await loadHook();
    renderHook(() => useDatabaseConfigured());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/session");
  });

  it("is configured when the session answer is unmarked", async () => {
    fetchMock.mockResolvedValue(sessionAnswer(200));
    const useDatabaseConfigured = await loadHook();
    const { result } = renderHook(() => useDatabaseConfigured());
    await waitFor(() => expect(result.current).toBe(true));
  });

  it("is not configured when the site says it has no database", async () => {
    fetchMock.mockResolvedValue(
      sessionAnswer(200, { [siteDatabaseHeader]: siteWithoutDatabase }),
    );
    const useDatabaseConfigured = await loadHook();
    const { result } = renderHook(() => useDatabaseConfigured());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(result.current).toBe(false);
  });

  it("is not configured when the session answer fails", async () => {
    fetchMock.mockResolvedValue(sessionAnswer(500));
    const useDatabaseConfigured = await loadHook();
    const { result } = renderHook(() => useDatabaseConfigured());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(result.current).toBe(false);
  });

  it("is not configured when the request cannot be made", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const useDatabaseConfigured = await loadHook();
    const { result } = renderHook(() => useDatabaseConfigured());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(result.current).toBe(false);
  });

  it("shares one request between every part of the page that asks", async () => {
    fetchMock.mockResolvedValue(sessionAnswer(200));
    const useDatabaseConfigured = await loadHook();
    const Asker = ({ name }: { name: string }) => (
      <span>{`${name} ${useDatabaseConfigured() ? "configured" : "unknown"}`}</span>
    );
    render(
      <>
        <Asker name="header" />
        <Asker name="footer" />
      </>,
    );
    expect(await screen.findByText("header configured")).toBeInTheDocument();
    expect(await screen.findByText("footer configured")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
