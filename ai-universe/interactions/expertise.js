// Provisional capability descriptions, not claims about completed projects.
export const expertise = {
  AI: {title:'Artificial intelligence',description:'Explore how AI, software and automation can work together in a single digital experience.'},
  WEB: {title:'Web development',description:'Responsive websites, interactive interfaces and modern front-end architecture.'},
  AGENTS: {title:'AI agents',description:'Tool-enabled assistants, task orchestration and intelligent workflows.'},
  APPS: {title:'Applications',description:'Practical software experiences, application interfaces and integrations.'},
  PYTHON: {title:'Python',description:'Data processing, scripting, backend services and AI experimentation.'},
  RAG: {title:'Retrieval-augmented generation',description:'Search, knowledge retrieval and grounded AI responses.'},
  AUTOMATION: {title:'Automation',description:'Connecting tools and reducing repetitive work through automated workflows.'}
};
export const expertiseKeys = Object.keys(expertise);
export function nextSelection(current, requested) {
  if(requested===null)return null;
  if(!Object.hasOwn(expertise,requested))return current;
  return current===requested?null:requested;
}
export function focusStep(current, target, immediate=false) {
  return immediate ? target : Math.abs(target-current)<.002 ? target : current+(target-current)*.10;
}
