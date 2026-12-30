import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PlaceBrowseModal from "@/components/place-browse-modal";
import { fetchJsonCached } from "@/utils/fetch-json";

vi.mock("@/utils/fetch-json", () => ({ fetchJsonCached: vi.fn(async () => ({ features: [] })) }));

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

type Props = React.ComponentProps<typeof PlaceBrowseModal>;
const modal = (props: Partial<Props> = {}) => (
  <PlaceBrowseModal open onClose={() => {}} browseType="county" onTypeChange={() => {}} onSelectPlace={() => {}} {...props} />
);

function renderModal(props: Partial<Props> = {}) {
  const onSelectPlace = vi.fn();
  render(modal({ onSelectPlace, ...props }));
  return onSelectPlace;
}

const alpine = () => screen.getByText("Alpine").closest("a")!;

describe("PlaceBrowseModal", () => {
  it("links to every county even while closed", () => {
    renderModal({ open: false });
    const links = screen.getAllByRole("link", { hidden: true });
    expect(links).toHaveLength(58);
    expect(links[0]).toHaveAttribute("href", `${base}/county/alameda/`);
    expect(links[0]).toHaveTextContent("Alameda County");
  });

  it("lists all cities and filters them", () => {
    renderModal({ browseType: "city" });
    // hidden: true skips the visibility check, which is slow for 697 links
    const cities = () => screen.queryAllByRole("link", { hidden: true }).map((a) => a.textContent);
    expect(cities()).toHaveLength(697);

    const search = screen.getByPlaceholderText("Search cities...");
    fireEvent.change(search, { target: { value: "santa mon" } });
    expect(cities()).toEqual(["Santa Monica"]);
    fireEvent.change(search, { target: { value: "zzz" } });
    expect(screen.getByText('No cities matching "zzz"')).toBeInTheDocument();
  });

  it("downloads the numbers of the listed places ahead, but nothing while closed", () => {
    vi.mocked(fetchJsonCached).mockClear();
    const { rerender } = render(modal({ open: false }));
    expect(fetchJsonCached).not.toHaveBeenCalled();

    for (const browseType of ["county", "city"] as const) {
      rerender(modal({ browseType }));
      expect(fetchJsonCached).toHaveBeenLastCalledWith(expect.stringContaining(`${browseType}-labels`));
    }
  });

  it("starts each list at its top, also when reopened", () => {
    const { rerender } = render(modal());
    const list = screen.getByRole("list").parentElement!;
    const scrollThen = (props: Partial<Props>) => { list.scrollTop = 900; rerender(modal(props)); };

    scrollThen({ browseType: "city" });
    expect(list.scrollTop).toBe(0);
    scrollThen({ open: false });
    rerender(modal());
    expect(list.scrollTop).toBe(0);
  });

  it("switches to a place on a plain click, without reloading the app", () => {
    const onSelectPlace = renderModal();
    const click = createEvent.click(alpine());
    fireEvent(alpine(), click);
    expect(click.defaultPrevented).toBe(true);
    expect(onSelectPlace).toHaveBeenCalledWith("county", "Alpine");
  });

  it.each(["ctrlKey", "metaKey", "shiftKey", "altKey"])("leaves a click with %s to the browser", (key) => {
    const onSelectPlace = renderModal();
    const click = createEvent.click(alpine(), { [key]: true });
    fireEvent(alpine(), click);
    expect(click.defaultPrevented).toBe(false);
    expect(onSelectPlace).not.toHaveBeenCalled();
  });
});
