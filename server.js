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
const ENVIRONMENTS_FILE = join(DATA_DIR, 'environments.json');
const ENV_NAMES_DIR = join(DATA_DIR, 'env-names');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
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
ensureDir(ENV_NAMES_DIR);
initFile(CONFIG_FILE, { proxyBaseUrl: '', apiGatewayBaseUrl: '', activeEnvironmentId: null });
initFile(COMPONENTS_FILE, []);
initFile(FLOWS_FILE, []);
initFile(SERVICES_FILE, []);
initFile(ENVIRONMENTS_FILE, []);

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
    let components = readJson(COMPONENTS_FILE);
    // Lazy migration: awsUrl → awsFunctionName
    let dirty = false;
    components = components.map((c) => {
      if (c.awsUrl !== undefined && c.awsFunctionName === undefined) {
        const { awsUrl, ...rest } = c;
        dirty = true;
        return { ...rest, awsFunctionName: awsUrl };
      }
      return c;
    });
    if (dirty) {
      writeJson(COMPONENTS_FILE, components);
    }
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

// Environments routes
app.get('/api/environments', (req, res) => {
  try {
    res.json(readJson(ENVIRONMENTS_FILE));
  } catch {
    res.status(500).json({ error: 'Failed to read environments' });
  }
});

app.post('/api/environments', (req, res) => {
  try {
    const environments = readJson(ENVIRONMENTS_FILE);
    const { name, envKey, awsRegion, awsAccountId } = req.body;
    if (!name || !envKey || !awsRegion || !awsAccountId) {
      return res.status(400).json({ error: 'name, envKey, awsRegion, awsAccountId required' });
    }
    const newEnv = {
      id: crypto.randomUUID(),
      name,
      envKey,
      awsRegion,
      awsAccountId,
      createdAt: new Date().toISOString(),
    };
    environments.push(newEnv);
    writeJson(ENVIRONMENTS_FILE, environments);
    // Create empty env-names file for this environment
    const envNamesFile = join(ENV_NAMES_DIR, `${newEnv.id}.json`);
    writeJson(envNamesFile, {});
    res.status(201).json(newEnv);
  } catch {
    res.status(500).json({ error: 'Failed to create environment' });
  }
});

app.put('/api/environments/:id', (req, res) => {
  try {
    const environments = readJson(ENVIRONMENTS_FILE);
    const index = environments.findIndex((e) => e.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Environment not found' });
    environments[index] = { ...environments[index], ...req.body, id: req.params.id };
    writeJson(ENVIRONMENTS_FILE, environments);
    res.json(environments[index]);
  } catch {
    res.status(500).json({ error: 'Failed to update environment' });
  }
});

app.delete('/api/environments/:id', (req, res) => {
  try {
    const environments = readJson(ENVIRONMENTS_FILE);
    const index = environments.findIndex((e) => e.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Environment not found' });
    environments.splice(index, 1);
    writeJson(ENVIRONMENTS_FILE, environments);
    // Clean up env-names file
    const envNamesFile = join(ENV_NAMES_DIR, `${req.params.id}.json`);
    if (fs.existsSync(envNamesFile)) {
      fs.unlinkSync(envNamesFile);
    }
    res.status(204).send();
  } catch {
    res.status(500).json({ error: 'Failed to delete environment' });
  }
});

// Env-names routes
app.get('/api/env-names/:envId', (req, res) => {
  try {
    const envNamesFile = join(ENV_NAMES_DIR, `${req.params.envId}.json`);
    if (!fs.existsSync(envNamesFile)) {
      return res.json({});
    }
    res.json(readJson(envNamesFile));
  } catch {
    res.status(500).json({ error: 'Failed to read env-names' });
  }
});

app.put('/api/env-names/:envId/:compId', (req, res) => {
  try {
    const envNamesFile = join(ENV_NAMES_DIR, `${req.params.envId}.json`);
    const names = fs.existsSync(envNamesFile) ? readJson(envNamesFile) : {};
    const { name } = req.body;
    if (typeof name !== 'string') return res.status(400).json({ error: 'name required' });
    names[req.params.compId] = name;
    writeJson(envNamesFile, names);
    res.json({ envId: req.params.envId, compId: req.params.compId, name });
  } catch {
    res.status(500).json({ error: 'Failed to set env-name' });
  }
});

app.delete('/api/env-names/:envId/:compId', (req, res) => {
  try {
    const envNamesFile = join(ENV_NAMES_DIR, `${req.params.envId}.json`);
    if (!fs.existsSync(envNamesFile)) return res.status(204).send();
    const names = readJson(envNamesFile);
    delete names[req.params.compId];
    writeJson(envNamesFile, names);
    res.status(204).send();
  } catch {
    res.status(500).json({ error: 'Failed to delete env-name' });
  }
});

app.listen(PORT, () => {
  console.log(`AWS Flow API server running at http://localhost:${PORT}`);
});
