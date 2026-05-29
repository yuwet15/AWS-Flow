import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const DATA_DIR = join(__dirname, 'data');
const CONFIG_FILE = join(DATA_DIR, 'config.json');
const COMPONENTS_FILE = join(DATA_DIR, 'components.json');
const FLOWS_FILE = join(DATA_DIR, 'flows.json');
const SERVICES_FILE = join(DATA_DIR, 'services.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function initFile(filePath, defaultValue) {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(defaultValue, null, 2), 'utf-8');
  }
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

ensureDataDir();
initFile(CONFIG_FILE, { proxyBaseUrl: '', apiGatewayBaseUrl: '' });
initFile(COMPONENTS_FILE, []);
initFile(FLOWS_FILE, []);
initFile(SERVICES_FILE, []);

// Config routes
app.get('/api/config', (req, res) => {
  try {
    const config = readJson(CONFIG_FILE);
    res.json(config);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read config' });
  }
});

app.put('/api/config', (req, res) => {
  try {
    const config = req.body;
    writeJson(CONFIG_FILE, config);
    res.json(config);
  } catch (err) {
    res.status(500).json({ error: 'Failed to write config' });
  }
});

// Components routes
app.get('/api/components', (req, res) => {
  try {
    const components = readJson(COMPONENTS_FILE);
    res.json(components);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read components' });
  }
});

app.post('/api/components', (req, res) => {
  try {
    const components = readJson(COMPONENTS_FILE);
    const newComponent = {
      ...req.body,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    components.push(newComponent);
    writeJson(COMPONENTS_FILE, components);
    res.status(201).json(newComponent);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create component' });
  }
});

app.put('/api/components/:id', (req, res) => {
  try {
    const components = readJson(COMPONENTS_FILE);
    const index = components.findIndex((c) => c.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Component not found' });
    }
    components[index] = { ...components[index], ...req.body, id: req.params.id };
    writeJson(COMPONENTS_FILE, components);
    res.json(components[index]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update component' });
  }
});

app.delete('/api/components/:id', (req, res) => {
  try {
    const components = readJson(COMPONENTS_FILE);
    const index = components.findIndex((c) => c.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Component not found' });
    }
    components.splice(index, 1);
    writeJson(COMPONENTS_FILE, components);
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete component' });
  }
});

// Flows routes
app.get('/api/flows', (req, res) => {
  try {
    const flows = readJson(FLOWS_FILE);
    const summaries = flows.map(({ id, name, description, nodes, createdAt, updatedAt }) => ({
      id,
      name,
      description,
      nodeCount: (nodes || []).length,
      componentIds: [...new Set((nodes || []).filter((n) => n.componentId).map((n) => n.componentId))],
      createdAt,
      updatedAt,
    }));
    res.json(summaries);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read flows' });
  }
});

app.get('/api/flows/:id', (req, res) => {
  try {
    const flows = readJson(FLOWS_FILE);
    const flow = flows.find((f) => f.id === req.params.id);
    if (!flow) {
      return res.status(404).json({ error: 'Flow not found' });
    }
    res.json(flow);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read flow' });
  }
});

app.post('/api/flows', (req, res) => {
  try {
    const flows = readJson(FLOWS_FILE);
    const now = new Date().toISOString();
    const newFlow = {
      ...req.body,
      id: crypto.randomUUID(),
      nodes: req.body.nodes || [],
      edges: req.body.edges || [],
      createdAt: now,
      updatedAt: now,
    };
    flows.push(newFlow);
    writeJson(FLOWS_FILE, flows);
    res.status(201).json(newFlow);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create flow' });
  }
});

app.put('/api/flows/:id', (req, res) => {
  try {
    const flows = readJson(FLOWS_FILE);
    const index = flows.findIndex((f) => f.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Flow not found' });
    }
    flows[index] = {
      ...req.body,
      id: req.params.id,
      updatedAt: new Date().toISOString(),
    };
    writeJson(FLOWS_FILE, flows);
    res.json(flows[index]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update flow' });
  }
});

app.delete('/api/flows/:id', (req, res) => {
  try {
    const flows = readJson(FLOWS_FILE);
    const index = flows.findIndex((f) => f.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Flow not found' });
    }
    flows.splice(index, 1);
    writeJson(FLOWS_FILE, flows);
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete flow' });
  }
});

// Services routes
app.get('/api/services', (req, res) => {
  try { res.json(readJson(SERVICES_FILE)); }
  catch { res.status(500).json({ error: 'Failed to read services' }); }
});

app.post('/api/services', (req, res) => {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string') return res.status(400).json({ error: 'name required' });
    const services = readJson(SERVICES_FILE);
    const trimmed = name.trim();
    if (services.includes(trimmed)) return res.status(409).json({ error: 'Already exists' });
    services.push(trimmed);
    services.sort();
    writeJson(SERVICES_FILE, services);
    res.status(201).json(services);
  } catch { res.status(500).json({ error: 'Failed to create service' }); }
});

app.delete('/api/services/:name', (req, res) => {
  try {
    const services = readJson(SERVICES_FILE);
    const filtered = services.filter(s => s !== decodeURIComponent(req.params.name));
    writeJson(SERVICES_FILE, filtered);
    res.status(204).send();
  } catch { res.status(500).json({ error: 'Failed to delete service' }); }
});

app.listen(PORT, () => {
  console.log(`AWS Flow API server running at http://localhost:${PORT}`);
});
