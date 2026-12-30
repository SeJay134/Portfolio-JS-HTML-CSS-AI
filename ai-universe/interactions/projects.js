export const projects = {
  assistant: ['Portfolio_AI_RAG_ChatBot','Portfolio RAG Chatbot',
    'A local Qwen 2.5 assistant retrieves portfolio information to answer questions about Sergei and his work.'],
  web: ['Portfolio-JS-HTML-CSS-AI','Interactive Portfolio',
    'This portfolio combines a React and TypeScript site with a Three.js experiment in interactive navigation.'],
  api: ['Open-API-Project-JS','Open API Project',
    'Explore weather forecasts through the Open-Meteo API.'],
  gdp: ['GDP-Dashboard-Python','World GDP Dashboard',
    'A Python and Streamlit application for exploring GDP across countries.'],
  sales: ['Chocolate-Sales-Dashboard-Python','Chocolate Sales Dashboard',
    'A Python dashboard focused on chocolate sales data.'],
  pipeline: ['World_Happiness_Pipeline','World Happiness Pipeline',
    'A data pipeline for the World Happiness dataset.'],
  scraping: ['WebScraping-and-Dashboard-Proj-Python','MLB History Dashboard',
    'Explore baseball history with a Python scraping and reporting workflow.']
};
export const routes={
  WEB:['web','api'], AGENTS:['assistant'], APPS:['gdp','sales'],
  PYTHON:['scraping','gdp','sales'], RAG:['assistant'], AUTOMATION:['pipeline','scraping']
};
export function matchProjects(input,previous=[]){
  const text=input.toLowerCase();
  const matches=[];
  for(const [pattern,keys] of [
    [/chat|rag|agent|qwen|assistant|чат|бот|агент|нейро|ии\b|\bai\b/,['assistant']],
    [/gdp|ввп|streamlit/,['gdp']], [/sales|chocol|продаж|шокол/,['sales']],
    [/scrap|парс/,['scraping']], [/happiness|pipeline|счаст|конвейер/,['pipeline']],
    [/dashboard|дашборд|аналит|data/,['gdp','sales','scraping']],
    [/python|питон|пайтон/,routes.PYTHON],[/automat|автомат/,routes.AUTOMATION],
    [/api\b/,['api']], [/web|react|three|сайт|веб|javascript|typescript|orbit/,routes.WEB]
  ]) if(pattern.test(text)) matches.push(...keys);
  if(matches.length)return [...new Set(matches)].slice(0,3);
  if(/more|link|github|подроб|ссыл|ещ[её]/.test(text)&&previous.length)return previous;
  return /projects?|portfolio|проект|портфолио|sergei|серге/.test(text)?['web','assistant','gdp']:[];
}

export const covers={
 assistant:['portfolio-artwork','Python · FAISS · Ollama'],
 web:['portfolio-artwork','React · TypeScript · Three.js'],
 api:['weather-explorer-preview','JavaScript · Open-Meteo'],
 sales:['chocolate','Streamlit · Pandas · Plotly'],
 gdp:['gdp','Python · Streamlit · Pandas'],
 pipeline:['world-happiness','Python · Prefect · ETL'],
 scraping:['mlb-history','Selenium · SQLite · Streamlit']
};
