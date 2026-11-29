import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { SegmentCutInfo } from '../segmentCutInfo';
import { summarizeSegmentCutInfos } from '../segmentCutInfo';
import { formatDuration } from '../util/duration';
import { dangerColor, saveColor, warningColor } from '../colors';
import Spinner from './Spinner';

const formatSeconds = (seconds: number) => formatDuration({ seconds, shorten: true });

function Badge({ color, children }: { color: string, children: ReactNode }) {
  const style: CSSProperties = {
    color,
    border: `1px solid ${color}`,
    borderRadius: '.3em',
    padding: '0 .3em',
    marginLeft: '.5em',
    whiteSpace: 'nowrap',
  };
  return <span style={style}>{children}</span>;
}

export default function SegmentCutInfoList({ infos, analyzing }: { infos: SegmentCutInfo[], analyzing: boolean }) {
  const { t } = useTranslation();

  if (analyzing) {
    return (
      <div style={{ fontSize: '.85em', color: 'var(--gray-11)' }}>
        <Spinner />
        {' '}
        {t('Analyzing segments…')}
      </div>
    );
  }

  if (infos.length === 0) return null;

  const summary = summarizeSegmentCutInfos(infos);
  const allLossless = summary.lossless === infos.length;

  return (
    <div>
      <div style={{ fontSize: '.9em' }}>
        {allLossless ? (
          <span style={{ color: saveColor }}>{t('All {{count}} clips will be lossless copies.', { count: infos.length })}</span>
        ) : (
          <>
            {summary.lossless > 0 && <span style={{ color: saveColor }}>{t('{{count}} lossless', { count: summary.lossless })}</span>}
            {summary.lossless > 0 && (summary.partialEncode > 0 || summary.fullEncode > 0 || summary.unavailable > 0) && <span> · </span>}
            {summary.partialEncode > 0 && <span style={{ color: warningColor }}>{t('{{count}} partially re-encoded', { count: summary.partialEncode })}</span>}
            {summary.partialEncode > 0 && (summary.fullEncode > 0 || summary.unavailable > 0) && <span> · </span>}
            {summary.fullEncode > 0 && <span style={{ color: warningColor }}>{t('{{count}} fully re-encoded', { count: summary.fullEncode })}</span>}
            {summary.fullEncode > 0 && summary.unavailable > 0 && <span> · </span>}
            {summary.unavailable > 0 && <span style={{ color: dangerColor }}>{t('{{count}} cannot use smart cut', { count: summary.unavailable })}</span>}
            {summary.totalEncodedDuration > 0 && (
              <span style={{ color: 'var(--gray-11)' }}>
                {' '}
                {t('({{duration}} will be re-encoded in total)', { duration: formatSeconds(summary.totalEncodedDuration) })}
              </span>
            )}
          </>
        )}
      </div>

      <div style={{ maxHeight: '9em', overflowY: 'auto', marginTop: '.4em', fontSize: '.85em' }}>
        {infos.map((info, i) => {
          const { segment, mode, encodedDuration, detail } = info;
          return (
            <div key={segment.originalIndex} style={{ display: 'flex', alignItems: 'baseline', gap: '.4em', lineHeight: '1.6' }}>
              <span style={{ color: 'var(--gray-11)', minWidth: '2.5em' }}>{`#${i + 1}`}</span>
              <span style={{ minWidth: '9em' }}>
                {segment.name != null && segment.name !== '' ? `${segment.name} ` : ''}
                <span style={{ color: 'var(--gray-11)' }}>{`${formatSeconds(segment.start)} → ${formatSeconds(segment.end)}`}</span>
              </span>
              {mode === 'lossless' && <Badge color={saveColor}>{t('Lossless')}</Badge>}
              {mode === 'partial-encode' && <Badge color={warningColor}>{t('Re-encode {{duration}}', { duration: formatSeconds(encodedDuration) })}</Badge>}
              {mode === 'full-encode' && <Badge color={warningColor}>{t('Re-encode whole clip ({{duration}})', { duration: formatSeconds(encodedDuration) })}</Badge>}
              {mode === 'unavailable' && <Badge color={dangerColor}>{t('Smart cut unavailable')}</Badge>}
              {detail != null && <span style={{ color: 'var(--gray-11)', fontSize: '.9em' }}>{detail}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
