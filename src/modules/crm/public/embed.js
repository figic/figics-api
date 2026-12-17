(function () {
  var script = document.currentScript;
  if (!script) return;

  var projectId = script.getAttribute('data-project-id');
  var formSlug = script.getAttribute('data-form-slug');
  if (!projectId || !formSlug) {
    console.error('[Figics] embed.js requires data-project-id and data-form-slug');
    return;
  }

  var apiBase =
    script.getAttribute('data-api-base') ||
    (function () {
      try {
        return new URL(script.src).origin;
      } catch (error) {
        return '';
      }
    })();
  if (!apiBase) {
    console.error('[Figics] could not resolve API base for embed.js');
    return;
  }

  var formUrl =
    apiBase.replace(/\/$/, '') +
    '/v1/public/crm/projects/' +
    encodeURIComponent(projectId) +
    '/forms/' +
    encodeURIComponent(formSlug);

  var mount = document.createElement('div');
  mount.className = 'figics-form';
  mount.setAttribute('data-figics-form', formSlug);
  script.parentNode.insertBefore(mount, script.nextSibling);
  mount.textContent = 'Loading form…';

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (attrs[key] == null || attrs[key] === false) return;
        if (key === 'className') node.className = attrs[key];
        else if (key === 'text') node.textContent = attrs[key];
        else node.setAttribute(key, attrs[key] === true ? '' : String(attrs[key]));
      });
    }
    (children || []).forEach(function (child) {
      if (child == null) return;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  }

  function fieldControl(field) {
    var name = field.key;
    var required = Boolean(field.required);
    if (field.type === 'textarea') {
      return el('textarea', { name: name, required: required, rows: 4 });
    }
    if (field.type === 'select') {
      var select = el('select', { name: name, required: required }, [
        el('option', { value: '', text: 'Select' }),
      ]);
      (field.options || []).forEach(function (option) {
        select.appendChild(el('option', { value: option, text: option }));
      });
      return select;
    }
    if (field.type === 'checkbox') {
      return el('input', { type: 'checkbox', name: name, value: 'true' });
    }
    var type =
      field.type === 'email'
        ? 'email'
        : field.type === 'phone'
          ? 'tel'
          : field.type === 'number'
            ? 'number'
            : 'text';
    return el('input', { type: type, name: name, required: required });
  }

  function renderField(field) {
    return el('label', { className: 'figics-field' }, [
      el('span', { text: field.label + (field.required ? ' *' : '') }),
      fieldControl(field),
    ]);
  }

  function renderContent(node, fieldMap) {
    if (!node || !node.type) return null;
    if (node.type === 'heading') {
      var level = Number(node.level || 2);
      if (!(level >= 1 && level <= 6)) level = 2;
      return el('h' + level, { text: node.text || '' });
    }
    if (node.type === 'paragraph') {
      return el('p', { text: node.text || '' });
    }
    if (node.type === 'field') {
      var field = fieldMap[node.fieldKey];
      return field ? renderField(field) : null;
    }
    return null;
  }

  function renderForm(schema) {
    var fieldMap = {};
    (schema.fields || []).forEach(function (field) {
      fieldMap[field.key] = field;
    });

    var form = el('form', { className: 'figics-form-inner', novalidate: false });
    var layout = Array.isArray(schema.layout) ? schema.layout : [];
    var rendered = false;

    layout.forEach(function (section) {
      if (!section || section.type !== 'section') return;
      var children = Array.isArray(section.children) ? section.children : [];
      children.forEach(function (child) {
        if (child && child.type === 'row') {
          var columns = Array.isArray(child.columns) ? child.columns : [];
          var row = el('div', {
            className: 'figics-row',
            style: 'display:grid;gap:1rem;grid-template-columns:repeat(' + Math.max(1, columns.length) + ',minmax(0,1fr));',
          });
          columns.forEach(function (column) {
            var col = el('div', { className: 'figics-col' });
            (column.children || []).forEach(function (content) {
              var node = renderContent(content, fieldMap);
              if (node) col.appendChild(node);
            });
            row.appendChild(col);
          });
          form.appendChild(row);
          rendered = true;
          return;
        }
        var node = renderContent(child, fieldMap);
        if (node) {
          form.appendChild(node);
          rendered = true;
        }
      });
    });

    if (!rendered) {
      (schema.fields || []).forEach(function (field) {
        form.appendChild(renderField(field));
      });
    }

    form.appendChild(el('button', { type: 'submit', text: 'Submit' }));
    var status = el('p', { className: 'figics-status', style: 'display:none;' });
    form.appendChild(status);

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      status.style.display = 'none';
      var data = new FormData(form);
      var payload = {};
      (schema.fields || []).forEach(function (field) {
        if (field.type === 'checkbox') {
          payload[field.key] = data.get(field.key) === 'true';
          return;
        }
        var value = data.get(field.key);
        payload[field.key] = value == null ? '' : String(value);
      });

      fetch(formUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          payload: payload,
          sourceMeta: { pageUrl: location.href, referrer: document.referrer || '' },
        }),
      })
        .then(function (response) {
          if (!response.ok) throw new Error('Submission failed');
          return response.json().catch(function () {
            return {};
          });
        })
        .then(function () {
          if (schema.submitRedirectUrl) {
            location.href = schema.submitRedirectUrl;
            return;
          }
          status.style.display = '';
          status.textContent = schema.successMessage || 'Thanks — we received your message.';
          form.reset();
        })
        .catch(function () {
          status.style.display = '';
          status.textContent = 'Something went wrong. Please try again.';
        });
    });

    mount.textContent = '';
    mount.appendChild(form);
  }

  fetch(formUrl, { headers: { accept: 'application/json' } })
    .then(function (response) {
      if (!response.ok) throw new Error('Form not found');
      return response.json();
    })
    .then(renderForm)
    .catch(function () {
      mount.textContent = 'Unable to load form.';
    });
})();
