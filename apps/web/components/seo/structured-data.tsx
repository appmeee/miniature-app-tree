import {
  generateOrganizationSchema,
  generateSoftwareApplicationSchema,
  generateFAQSchema,
  generateWebSiteSchema,
  generateBreadcrumbSchema,
  SEO_CONFIG,
} from "@/lib/seo/config";

const baseUrl = SEO_CONFIG.siteUrl;

interface StructuredDataProps {
  type: "organization" | "software" | "faq" | "website" | "breadcrumb" | "all";
  breadcrumbs?: { name: string; url: string }[];
}

/**
 * Injects JSON-LD structured data into the page
 * Use this component in page layouts for rich search results
 */
export function StructuredData({ type, breadcrumbs }: StructuredDataProps) {
  const schemas: object[] = [];

  if (type === "all" || type === "organization") {
    schemas.push(generateOrganizationSchema());
  }

  if (type === "all" || type === "software") {
    schemas.push(generateSoftwareApplicationSchema());
  }

  if (type === "all" || type === "faq") {
    schemas.push(generateFAQSchema());
  }

  if (type === "all" || type === "website") {
    schemas.push(generateWebSiteSchema());
  }

  if (type === "breadcrumb" && breadcrumbs) {
    schemas.push(generateBreadcrumbSchema(breadcrumbs));
  }

  return (
    <>
      {schemas.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
    </>
  );
}

/**
 * Home page structured data - includes all relevant schemas
 */
export function HomeStructuredData() {
  return <StructuredData type="all" />;
}

/**
 * Download page structured data
 */
export function DownloadStructuredData() {
  return (
    <>
      <StructuredData type="software" />
      <StructuredData
        type="breadcrumb"
        breadcrumbs={[
          { name: "Home", url: baseUrl },
          { name: "Download", url: `${baseUrl}/download` },
        ]}
      />
    </>
  );
}

/**
 * Features page structured data
 */
export function FeaturesStructuredData() {
  return (
    <>
      <StructuredData type="software" />
      <StructuredData type="faq" />
      <StructuredData
        type="breadcrumb"
        breadcrumbs={[
          { name: "Home", url: baseUrl },
          { name: "Features", url: `${baseUrl}/features` },
        ]}
      />
    </>
  );
}
