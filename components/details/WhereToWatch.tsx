import { useListing } from "@/components/listings/ListingsProvider";
import type { AnimeTitle } from "@/lib/catalog";
import { availabilityOf, type Availability, type ServiceLink, type StreamingLookup } from "@/lib/streaming/availability";
import { MAIN_SERVICES } from "./serviceBrands";
import styles from "./WhereToWatch.module.css";

function ServiceIcon({ site, url }: ServiceLink) {
  const { background, color, path } = MAIN_SERVICES[site] ?? { background: "var(--ink)", color: "var(--white)" };
  const face = path
    ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} fill="currentColor" /></svg>
    : <b aria-hidden="true">{site}</b>;
  const shared = { className: styles.icon, style: { background, color }, title: site, "aria-label": site };
  return url
    ? <a {...shared} href={url} target="_blank" rel="noreferrer">{face}</a>
    : <div {...shared} role="img">{face}</div>;
}

/** Icons for the main services. Smaller ones only show when there is nothing else. */
function ServiceIcons({ services }: { services: readonly ServiceLink[] }) {
  const main = services.filter(({ site }) => MAIN_SERVICES[site]);
  return (
    <ul className={styles.icons}>
      {(main.length ? main : services).map((service) => <li key={service.site}><ServiceIcon {...service} /></li>)}
    </ul>
  );
}

function Answer({ availability }: { availability: Availability }) {
  switch (availability.status) {
    case "checking":
      return <span role="status">Checking...</span>;
    case "not streaming":
      return "Not currently streaming";
    case "confirmed":
      return availability.services.length
        ? <ServiceIcons services={availability.services} />
        : <a href={availability.sourceUrl} target="_blank" rel="noreferrer">On a smaller service</a>;
    case "unconfirmed":
      return availability.services.length ? <ServiceIcons services={availability.services} /> : "Couldn't check right now";
    default: {
      const _exhaustive: never = availability;
      return _exhaustive;
    }
  }
}

export function WhereToWatch({ title, lookup }: { title: AnimeTitle; lookup: StreamingLookup }) {
  const availability = availabilityOf(lookup, useListing(title)?.streaming ?? []);
  return (
    <div>
      <dt>{availability.status === "unconfirmed" ? "Where to watch" : "Where to watch in the US"}</dt>
      <dd><Answer availability={availability} /></dd>
    </div>
  );
}
