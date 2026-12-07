import React from 'react';
import {
    DashboardLineIcon,
    MagicLineIcon,
} from '@ifrc-go/icons';
import {
    DateOutput,
    Description,
    Heading,
    Image,
    InlineLayout,
    ListView,
} from '@ifrc-go/ui';
import {
    isDefined,
    isTruthyString,
} from '@togglecorp/fujs';

import {
    ReportContentType,
    type ReportsQuery,
} from '#generated/types/graphql';
import {
    formatFileSize,
    getFileTypeLabel,
} from '#utils/file';

import styles from './styles.module.css';

type Report = NonNullable<ReportsQuery['reports']>['results'][number]

type ReportCardProps = {
    report: Report;
}
function ReportCard({ report }: ReportCardProps) {
    const {
        coverImage,
        title,
        description,
        contentType,
        file,
        publishedAt,
        hasSummary,
    } = report;

    const fileMeta = contentType === ReportContentType.File && isDefined(file)
        ? [
            getFileTypeLabel(file.name),
            file.size > 0 ? formatFileSize(file.size) : undefined,
        ].filter(isTruthyString)
        : [];

    const hasAiSummary = contentType === ReportContentType.File && hasSummary;

    return (
        <InlineLayout
            className={styles.reportCard}
            before={
                isDefined(coverImage?.url) ? (
                    <Image
                        src={coverImage.url}
                        alt="Report"
                        size="sm"
                        withContainedFit
                        className={styles.coverImage}
                    />
                ) : (
                    <ListView
                        withCenteredContents
                        className={styles.defaultCoverImage}
                    >
                        <DashboardLineIcon
                            className={styles.dashboardIcon}
                        />
                    </ListView>
                )
            }
            contentAlignment="center"
            spacing="lg"
        >
            <ListView
                layout="block"
                spacing="3xs"
            >
                {contentType === ReportContentType.Iframe && (
                    <Description
                        withLightText
                    >
                        <InlineLayout
                            spacing="3xs"
                            before={<DashboardLineIcon />}
                        >
                            External Dashboard
                        </InlineLayout>
                    </Description>
                )}

                <div className={styles.titleRow}>
                    <Heading
                        level={4}
                    >
                        {title}
                    </Heading>
                    {hasAiSummary && (
                        <span className={styles.aiBadge}>
                            <MagicLineIcon className={styles.aiBadgeIcon} />
                            AI Summary
                        </span>
                    )}
                </div>
                <Description
                    withLightText
                    className={styles.description}
                >
                    {description}
                </Description>
                {(fileMeta.length > 0 || isDefined(publishedAt)) && (
                    <Description
                        withLightText
                        textSize="sm"
                        className={styles.meta}
                    >
                        {fileMeta.join(' · ')}
                        {fileMeta.length > 0 && isDefined(publishedAt) && ' · '}
                        {isDefined(publishedAt) && (
                            <>
                                Published
                                {' '}
                                <DateOutput
                                    value={publishedAt}
                                    format="dd MMM yyyy"
                                />
                            </>
                        )}
                    </Description>
                )}
            </ListView>
        </InlineLayout>
    );
}

export default ReportCard;
