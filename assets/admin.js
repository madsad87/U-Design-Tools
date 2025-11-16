(() => {
  const { createElement: h, render, useState } = wp.element;
  const { Button, Notice, TextareaControl, Spinner, Card, CardBody, CardHeader, TabPanel, TextControl, ColorPalette } = wp.components;
  const { __ } = wp.i18n;
  const apiFetch = wp.apiFetch;

  const defaultPalettePairs = [
    ['heading_color', 'background_color'],
    ['text_color', 'background_color'],
    ['link_color', 'background_color'],
    ['button_text_color', 'button_bg_color'],
  ];

  const palettes = window.udtPalettePresets || [];

  const App = () => {
    const [json, setJson] = useState('');
    const [diff, setDiff] = useState(null);
    const [status, setStatus] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [currentSettings, setCurrentSettings] = useState({});
    const [brand, setBrand] = useState({
      logo: '',
      primary_color: '#0d6efd',
      secondary_color: '#6c757d',
      background_color: '#ffffff',
      text_color: '#212529',
      heading_color: '#111111',
      link_color: '#0d6efd',
      body_font_family: 'Inter',
      primary_font_family: 'Inter',
    });

    const handleError = (message) => {
      setError(message || __('Something went wrong.', 'unite-design-tools'));
      setBusy(false);
    };

    const handleExport = async () => {
      setBusy(true);
      setError('');
      setStatus('');
      setDiff(null);
      try {
        const res = await apiFetch({
          url: udtSettings.restUrl + '/export',
          method: 'GET',
        });
        setCurrentSettings(res.settings || {});
        setJson(JSON.stringify(res.settings || {}, null, 2));
        setStatus(__('Exported current settings.', 'unite-design-tools'));
      } catch (e) {
        handleError(e?.message || e?.code);
      } finally {
        setBusy(false);
      }
    };

    const parseJson = () => {
      try {
        return JSON.parse(json || '{}');
      } catch (e) {
        handleError(__('Invalid JSON. Please fix and try again.', 'unite-design-tools'));
        return null;
      }
    };

    const handleValidate = async () => {
      const data = parseJson();
      if (!data) {
        return;
      }
      await applySettings({ settings: data, endpoint: 'validate', successText: __('Validated. Review the diff below.', 'unite-design-tools') });
    };

    const handleApply = async (incoming = null) => {
      const data = incoming || parseJson();
      if (!data) {
        return;
      }
      await applySettings({ settings: data, endpoint: 'apply', successText: __('Applied settings successfully.', 'unite-design-tools') });
    };

    const applySettings = async ({ settings, endpoint, successText }) => {
      setBusy(true);
      setError('');
      setStatus('');
      try {
        const res = await apiFetch({
          url: udtSettings.restUrl + '/' + endpoint,
          method: 'POST',
          data: { settings },
        });
        setDiff(res.diff || []);
        setStatus(successText);
        if (res.settings) {
          setCurrentSettings(res.settings);
          setJson(JSON.stringify(res.settings, null, 2));
        }
      } catch (e) {
        const msg = e?.message || e?.code || __('Request failed.', 'unite-design-tools');
        handleError(msg);
      } finally {
        setBusy(false);
      }
    };

    const DiffView = () => {
      if (!diff || !diff.length) {
        return h('p', null, __('No changes detected.', 'unite-design-tools'));
      }
      return h(
        'table',
        { className: 'udt-table' },
        h('thead', null, h('tr', null, h('th', null, __('Path', 'unite-design-tools')), h('th', null, __('From', 'unite-design-tools')), h('th', null, __('To', 'unite-design-tools')))),
        h(
          'tbody',
          null,
          diff.map((item, idx) =>
            h('tr', { key: idx },
              h('td', null, item.path),
              h('td', null, stringify(item.from)),
              h('td', null, stringify(item.to))
            )
          )
        )
      );
    };

    const stringify = (val) => {
      if (val === null || val === undefined) return '';
      if (typeof val === 'object') return JSON.stringify(val);
      return String(val);
    };

    const renderContrast = (colors) => {
      const pairs = defaultPalettePairs;
      const compute = (fg, bg) => {
        const c1 = hexToLinear(fg);
        const c2 = hexToLinear(bg);
        return Math.round(((Math.max(c1, c2) + 0.05) / (Math.min(c1, c2) + 0.05)) * 100) / 100;
      };
      return h('div', { style: { marginTop: 8 } },
        pairs.map(([fgKey, bgKey]) => {
          const fg = colors[fgKey];
          const bg = colors[bgKey];
          if (!fg || !bg) return null;
          const ratio = compute(fg, bg);
          const pass = ratio >= 4.5;
          return h('span', {
            key: fgKey + bgKey,
            className: `udt-chip ${pass ? 'pass' : 'fail'}`,
          }, `${fgKey} vs ${bgKey}: ${ratio}:1`);
        })
      );
    };

    const hexToLinear = (hex) => {
      const n = parseInt(hex.replace('#', ''), 16);
      const r = (n >> 16) & 255;
      const g = (n >> 8) & 255;
      const b = n & 255;
      const conv = (c) => {
        const v = c / 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * conv(r) + 0.7152 * conv(g) + 0.0722 * conv(b);
    };

    const applyPreset = async (preset) => {
      setStatus('');
      setError('');
      if (!currentSettings || Object.keys(currentSettings).length === 0) {
        await handleExport();
      }
      const merged = { ...currentSettings, ...preset.colors, ...preset.typography };
      setJson(JSON.stringify(merged, null, 2));
      setDiff(null);
      setStatus(__('Preset loaded. Review and apply.', 'unite-design-tools'));
    };

    const handleBrandChange = (key, value) => {
      setBrand((prev) => ({ ...prev, [key]: value }));
    };

    const buildBrandSettings = () => {
      return {
        primary_color: brand.primary_color,
        hover_color: brand.secondary_color,
        background_color: brand.background_color,
        text_color: brand.text_color,
        heading_color: brand.heading_color,
        link_color: brand.link_color,
        link_hover_color: brand.primary_color,
        button_bg_color: brand.primary_color,
        button_hover_bg_color: brand.secondary_color,
        button_text_color: '#ffffff',
        button_border_color: brand.secondary_color,
        primary_font_family: brand.primary_font_family,
        body_font_family: brand.body_font_family,
      };
    };

    const handleApplyBrandKit = async () => {
      setStatus('');
      setError('');
      // Ensure we have the latest baseline.
      if (!currentSettings || Object.keys(currentSettings).length === 0) {
        await handleExport();
      }
      const merged = { ...currentSettings, ...buildBrandSettings() };
      setJson(JSON.stringify(merged, null, 2));
      await handleApply(merged);
    };

    const openLogoPicker = () => {
      if (!wp.media || typeof wp.media !== 'function') {
        handleError(__('Media library unavailable. Ensure you are logged in and have media permissions.', 'unite-design-tools'));
        return;
      }
      const frame = wp.media({
        title: __('Select Logo', 'unite-design-tools'),
        button: { text: __('Use this logo', 'unite-design-tools') },
        multiple: false,
      });
      frame.on('select', () => {
        const attachment = frame.state().get('selection').first().toJSON();
        handleBrandChange('logo', attachment.url || '');
      });
      frame.open();
    };

    const HomeTab = () => h('div', null,
      h('p', null, __('Choose a preset palette or load current settings, then apply.', 'unite-design-tools')),
      h('div', { className: 'udt__grid' },
        palettes.map((preset) =>
          h('div', { className: 'udt-card', key: preset.id },
            h('strong', null, preset.name),
            h('div', { style: { margin: '8px 0' } },
              Object.entries(preset.colors).slice(0, 4).map(([key, value]) =>
                h('div', { key, style: { display: 'flex', alignItems: 'center', marginBottom: 4 } },
                  h('span', { style: { width: 16, height: 16, background: value, display: 'inline-block', border: '1px solid #ccc', marginRight: 6 } }),
                  h('code', null, value)
                )
              )
            ),
            renderContrast(preset.colors),
            h('div', { style: { marginTop: 8 } },
              h(Button, { variant: 'secondary', onClick: () => applyPreset(preset), disabled: busy }, __('Load preset', 'unite-design-tools')),
              h(Button, { variant: 'primary', onClick: () => { setJson(JSON.stringify({ ...currentSettings, ...preset.colors, ...preset.typography }, null, 2)); handleApply(); }, disabled: busy, style: { marginLeft: 6 } }, __('Apply preset', 'unite-design-tools'))
            )
          )
        )
      ),
      h('div', { style: { marginTop: 16 } },
        h(Button, { variant: 'secondary', onClick: handleExport, disabled: busy }, busy ? h(Spinner, null) : __('Load current settings', 'unite-design-tools'))
      )
    );

    const ImportExportTab = () => h('div', null,
      h('div', { className: 'udt__controls' },
        h(Button, { variant: 'primary', onClick: handleExport, disabled: busy }, busy ? h(Spinner, null) : __('Export current', 'unite-design-tools')),
        h(Button, { variant: 'secondary', onClick: handleValidate, disabled: busy }, __('Validate import', 'unite-design-tools')),
        h(Button, { variant: 'secondary', onClick: handleApply, disabled: busy }, __('Apply import', 'unite-design-tools')),
      ),
      h(TextareaControl, {
        label: __('Settings JSON', 'unite-design-tools'),
        value: json,
        onChange: setJson,
        rows: 18,
      }),
      h('h2', null, __('Changes', 'unite-design-tools')),
      busy ? h(Spinner, null) : h(DiffView, null)
    );

    const BrandKitTab = () => h('div', null,
      h('p', null, __('Set brand colors, fonts, and logo, then apply to theme settings.', 'unite-design-tools')),
      h('div', { className: 'udt__grid' },
        h('div', { className: 'udt-card' },
          h('strong', null, __('Logo', 'unite-design-tools')),
          h('div', { style: { marginTop: 8 } },
            h(Button, { variant: 'secondary', onClick: openLogoPicker }, __('Choose logo', 'unite-design-tools')),
            brand.logo && h('div', { style: { marginTop: 8 } }, h('img', { src: brand.logo, style: { maxWidth: '100%', height: 'auto' }, alt: '' }))
          )
        ),
        h('div', { className: 'udt-card' },
          h('strong', null, __('Colors', 'unite-design-tools')),
          ['primary_color', 'secondary_color', 'background_color', 'text_color', 'heading_color', 'link_color'].map((key) =>
            h(ColorRow, {
              key,
              label: key.replace('_', ' '),
              value: brand[key],
              onChange: (val) => handleBrandChange(key, val),
            })
          )
        ),
        h('div', { className: 'udt-card' },
          h('strong', null, __('Typography', 'unite-design-tools')),
          h(TextControl, {
            label: __('Heading font', 'unite-design-tools'),
            value: brand.primary_font_family,
            onChange: (val) => handleBrandChange('primary_font_family', val),
          }),
          h(TextControl, {
            label: __('Body font', 'unite-design-tools'),
            value: brand.body_font_family,
            onChange: (val) => handleBrandChange('body_font_family', val),
          })
        )
      ),
      h('div', { style: { marginTop: 12 } },
        h(Button, { variant: 'primary', onClick: handleApplyBrandKit, disabled: busy }, busy ? h(Spinner, null) : __('Apply brand kit', 'unite-design-tools'))
      )
    );

    const ColorRow = ({ label, value, onChange }) =>
      h('div', { style: { marginTop: 8 } },
        h('label', null, label),
        h('div', { style: { marginTop: 4 } },
          h(ColorPalette, {
            colors: [
              { name: 'Current', color: value },
              { name: 'Light', color: '#ffffff' },
              { name: 'Dark', color: '#000000' },
            ],
            value,
            onChange,
            disableCustomColors: false,
          })
        ),
        h(TextControl, { value, onChange })
      );

    return h(
      'div',
      { className: 'udt' },
      error && h(Notice, { status: 'error', isDismissible: true, onRemove: () => setError('') }, error),
      status && h(Notice, { status: 'success', isDismissible: true, onRemove: () => setStatus('') }, status),
      h(TabPanel, {
        className: 'udt__tabs',
        tabs: [
          { name: 'home', title: __('Design Palette', 'unite-design-tools') },
          { name: 'import', title: __('Import/Export', 'unite-design-tools') },
          { name: 'brand', title: __('Brand Kit', 'unite-design-tools') },
        ],
      }, (tab) => {
        if (tab.name === 'import') return h(ImportExportTab, null);
        if (tab.name === 'brand') return h(BrandKitTab, null);
        return h(HomeTab, null);
      })
    );
  };

  const mount = document.getElementById('udt-app');
  if (mount) {
    render(h(App, null), mount);
  }
})();
