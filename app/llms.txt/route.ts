import { PROJECTS, BUILDING } from "@/lib/data";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://premchalase.example";

function firstSentence(text: string): string {
  const match = text.match(/^.+?[.!?](?=\s|$)/);
  return (match ? match[0] : text).trim();
}

function buildProjectsSection(): string {
  return PROJECTS.map((project) => {
    const gist = firstSentence(project.description);
    return `- ${project.title}: ${project.subtitle} — ${project.metric}. ${gist}`;
  }).join("\n");
}

function buildBuildingSection(): string {
  return BUILDING.map(
    (item) => `- [${item.status}] ${item.title}: ${firstSentence(item.description)}`
  ).join("\n");
}

function buildBody(): string {
  return `# Prem Chalase

> Software Developer at Saktiware Technology. BCA, KLE Society's P.C. Jabin Science College, Hubli (2023–2026). Full-stack development, digital marketing, AI-assisted engineering, and real-world digital products.

## Projects
${buildProjectsSection()}

## Currently building
${buildBuildingSection()}

## Links
- Site: ${SITE_URL}
- GitHub: https://github.com/premchalase3-byte
- LinkedIn: https://www.linkedin.com/in/prem-chalase-21a572392/
- Email: premchalase3@gmail.com
`;
}

export const dynamic = "force-static";

export function GET() {
  return new Response(buildBody(), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
