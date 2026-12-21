<?php echo $this->extend('template/admin/main') ?>
<?php echo $this->section('content') ?>
<?php echo view('Modules\Mobility\Views\_nav', ['current' => $r['key'], 'resources' => $resources, 'newCount' => $newCount]) ?>
<div class="card mb-4">
    <div class="card-body">
        <form method="post" enctype="multipart/form-data" action="<?= base_url("modules/backend/mobility/{$r['key']}" . ($row ? "/{$row->id}" : '')) ?>">
            <?= csrf_field() ?>
            <div class="row g-3">
            <?php foreach ($r['fields'] as $f => [$label, $type, $opt]) :
                $val = old($f) ?? ($row->$f ?? ($type === 'bool' && $f === 'status' ? 1 : ''));
                $err = $errors[$f] ?? null;
                $wide = in_array($type, ['textarea', 'fares', 'multiselect', 'tiers', 'image'], true) || in_array($f, ['url_template', 'name', 'service_name', 'features', 'image'], true);
            ?>
                <div class="<?= $wide ? 'col-12' : 'col-md-6 col-lg-4' ?>">
                    <?php if ($type === 'bool') : ?>
                        <div class="form-check form-switch mt-4">
                            <input class="form-check-input" type="checkbox" role="switch" id="f_<?= $f ?>" name="<?= $f ?>" value="1" <?= $val ? 'checked' : '' ?>>
                            <label class="form-check-label" for="f_<?= $f ?>"><?= esc($label) ?></label>
                        </div>
                    <?php else : ?>
                        <label class="form-label fw-semibold" for="f_<?= $f ?>"><?= esc($label) ?><?= !empty($opt['required']) ? ' <span class="text-danger">*</span>' : '' ?></label>
                        <?php if ($type === 'select') : ?>
                            <select class="form-select" id="f_<?= $f ?>" name="<?= $f ?>">
                                <?php foreach ($opt['options'] as $k => $o) : ?><option value="<?= esc($k) ?>" <?= (string) $val === (string) $k ? 'selected' : '' ?>><?= esc($o) ?></option><?php endforeach ?>
                            </select>
                        <?php elseif ($type === 'location') : ?>
                            <select class="form-select" id="f_<?= $f ?>" name="<?= $f ?>">
                                <option value="">Choose…</option>
                                <?php foreach ($locations as $k => $o) : ?><option value="<?= $k ?>" <?= (string) $val === (string) $k ? 'selected' : '' ?>><?= esc($o) ?></option><?php endforeach ?>
                            </select>
                        <?php elseif ($type === 'multiselect') :
                            $opts = $opt['options'] === 'locations' ? $locations : $opt['options'];
                            $sel = is_array($val) ? $val : array_filter(explode(',', (string) $val)); ?>
                            <div class="border rounded p-2" style="max-height:220px;overflow:auto">
                                <div class="row row-cols-2 row-cols-md-4 g-1">
                                <?php foreach ($opts as $k => $o) : ?>
                                    <div class="col"><label class="form-check"><input class="form-check-input" type="checkbox" name="<?= $f ?>[]" value="<?= esc($k) ?>" <?= in_array((string) $k, array_map('strval', $sel), true) ? 'checked' : '' ?>> <span class="form-check-label"><?= esc($o) ?></span></label></div>
                                <?php endforeach ?>
                                </div>
                            </div>
                        <?php elseif ($type === 'image') :
                            $src = $val ? (preg_match('#^(https?:)?//#', $val) ? $val : ($val[0] === '/' ? rtrim(preg_replace('#/backend/?$#', '', rtrim(base_url(), '/')), '/') . $val : base_url('public/' . $val))) : ''; ?>
                            <div class="d-flex align-items-center gap-3">
                                <?php if ($src) : ?><img src="<?= esc($src) ?>" alt="" style="height:64px;max-width:200px;object-fit:contain;border:1px solid #e5e7eb;border-radius:10px;padding:4px;background:<?= !empty($row->dark) ? '#14161f' : '#fff' ?>"><?php endif ?>
                                <input class="form-control js-img <?= $err ? 'is-invalid' : '' ?>" type="file" id="f_<?= $f ?>" name="<?= $f ?>" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-max-w="<?= ($opt['dir'] ?? '') === 'hero' ? 2560 : 800 ?>">
                            </div>
                            <?php if ($src) : ?><div class="form-text">Leave empty to keep the current image.</div><?php endif ?>
                        <?php elseif ($type === 'tiers') :
                            if ($val && $val[0] === '[') {
                                $val = implode("\n", array_map(fn ($t) => ($t['max'] === null ? $t['min'] . '+' : ($t['min'] == $t['max'] ? $t['min'] : $t['min'] . '-' . $t['max'])) . ' = ' . rtrim(rtrim(number_format((float) $t['price'], 2, '.', ''), '0'), '.') . ' per ' . ($t['per'] === 'person' ? 'person' : 'trip'), json_decode($val, true) ?: []));
                            } ?>
                            <textarea class="form-control font-monospace <?= $err ? 'is-invalid' : '' ?>" id="f_<?= $f ?>" name="<?= $f ?>" rows="4" placeholder="<?= esc($opt['placeholder'] ?? '') ?>"><?= esc($val) ?></textarea>
                            <div class="form-text">Number of people = price, then <b>per trip</b> or <b>per person</b>. Use <code>9+</code> for "9 or more". Leave empty for one flat price.</div>
                        <?php elseif ($type === 'textarea' || $type === 'fares') :
                            if ($type === 'fares' && $val && $val[0] === '{') $val = implode("\n", array_map(fn ($k, $p) => "$k = $p", array_keys($j = json_decode($val, true) ?: []), $j)); ?>
                            <textarea class="form-control" id="f_<?= $f ?>" name="<?= $f ?>" rows="4" placeholder="<?= esc($opt['placeholder'] ?? '') ?>"><?= esc($val) ?></textarea>
                        <?php else : ?>
                            <input class="form-control <?= $err ? 'is-invalid' : '' ?>" id="f_<?= $f ?>" name="<?= $f ?>"
                                   type="<?= $type === 'money' ? 'number' : ($type === 'time' ? 'time' : ($type === 'number' ? 'number' : 'text')) ?>"
                                   <?= $type === 'money' ? 'step="0.01" min="0"' : '' ?> <?= isset($opt['min']) ? 'min="' . $opt['min'] . '"' : '' ?> <?= isset($opt['max']) ? 'max="' . $opt['max'] . '"' : '' ?>
                                   value="<?= esc($val) ?>" placeholder="<?= esc($opt['placeholder'] ?? '') ?>">
                        <?php endif ?>
                        <?php if ($err) : ?><div class="text-danger small mt-1"><?= esc($err) ?></div><?php endif ?>
                    <?php endif ?>
                </div>
            <?php endforeach ?>
            </div>
            <div class="d-flex gap-2 mt-4">
                <button class="btn btn-success"><i class="fas fa-save me-1"></i>Save</button>
                <a class="btn btn-light" href="<?= base_url("modules/backend/mobility/{$r['key']}") ?>">Cancel</a>
            </div>
        </form>
    </div>
</div>
<script>
/* Shrink big photos in the browser before upload, so they fit the server's upload limit. */
document.querySelectorAll('input.js-img').forEach(function (input) {
  input.addEventListener('change', function () {
    var file = input.files && input.files[0];
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) return;
    var maxW = Number(input.dataset.maxW) || 2560, limit = 1.9 * 1024 * 1024;
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      if (img.naturalWidth <= maxW && file.size <= limit) return URL.revokeObjectURL(url);
      var scale = Math.min(1, maxW / img.naturalWidth), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      var keepAlpha = file.type === 'image/png' && maxW <= 800;
      var tryQ = function (q) {
        c.toBlob(function (b) {
          if (b.size > limit && q > 0.5) return tryQ(q - 0.1);
          var out = new File([b], file.name.replace(/\.\w+$/, keepAlpha ? '.png' : '.jpg'), { type: b.type });
          var dt = new DataTransfer(); dt.items.add(out); input.files = dt.files;
          var note = input.parentNode.parentNode.querySelector('.js-img-note') || Object.assign(document.createElement('div'), { className: 'form-text js-img-note' });
          note.textContent = 'Resized to ' + c.width + '×' + c.height + ' (' + Math.round(b.size / 1024) + ' KB) for upload.';
          input.parentNode.after(note);
          URL.revokeObjectURL(url);
        }, keepAlpha ? 'image/png' : 'image/jpeg', q);
      };
      tryQ(0.86);
    };
    img.src = url;
  });
});
</script>
<?php echo $this->endSection() ?>
