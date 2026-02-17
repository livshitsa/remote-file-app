async function request(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const body = await res.json();
      if (body.error) msg = body.error;
    } catch {}
    throw new Error(msg);
  }
  return res;
}

export async function listDir(path) {
  const res = await request(`/api/list?path=${encodeURIComponent(path)}`);
  return res.json();
}

export async function readFile(path) {
  const res = await request(`/api/read?path=${encodeURIComponent(path)}`);
  return res.json();
}

export async function writeFile(path, content) {
  const res = await request(`/api/write?path=${encodeURIComponent(path)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  return res.json();
}

export async function createFile(path, content = '') {
  const res = await request(`/api/create?path=${encodeURIComponent(path)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  return res.json();
}

export async function createDir(path) {
  const res = await request(`/api/mkdir?path=${encodeURIComponent(path)}`, {
    method: 'POST',
  });
  return res.json();
}

export async function deleteItem(path) {
  const res = await request(`/api/delete?path=${encodeURIComponent(path)}`, {
    method: 'DELETE',
  });
  return res.json();
}

export async function uploadFiles(path, files) {
  const formData = new FormData();
  for (const file of files) {
    formData.append('files', file);
  }
  const res = await request(`/api/upload?path=${encodeURIComponent(path)}`, {
    method: 'POST',
    body: formData,
  });
  return res.json();
}

export async function renameItem(path, newPath) {
  const res = await request(`/api/rename?path=${encodeURIComponent(path)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ newPath }),
  });
  return res.json();
}
