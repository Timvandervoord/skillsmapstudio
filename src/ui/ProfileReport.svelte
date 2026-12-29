<script lang="ts">
  import type { SkillsMap } from '../core/schema';
  import type { Session } from '../state/session.svelte';
  import { nameRoles } from './describe-gap';
  import { formatLevel } from './describe-level';
  import { describeNoOutcomes, describeProfileRatings } from './describe-profile';
  import { getVisibleTitle } from './document-texts';
  import OutcomeLists from './OutcomeLists.svelte';
  import Report from './Report.svelte';
  import ReportSkill from './ReportSkill.svelte';
  import { getTexts } from './texts';

  let { session, map }: { session: Session; map: SkillsMap } = $props();

  const texts = $derived(getTexts());
  const { profile } = $derived(session.profileChoices);
</script>

{#if profile}
  <Report
    title={getVisibleTitle(map.title, texts.mapping)}
    name={texts.reports.profile}
    facts={[
      { label: texts.roleSide.role, value: nameRoles(map.roles).get(profile.role.id) ?? '' },
      { label: texts.roleSide.kind, value: texts.matrix.sides[profile.side].toLowerCase() },
    ]}
  >
    <p>{describeProfileRatings(profile, texts).text}</p>

    <h3>{texts.profile.skills}</h3>
    {#each profile.skills as { skill, level, outcomes, outcomesWithoutLevel } (skill.id)}
      {#if level}
        <ReportSkill name={skill.name} summary="{texts.specification.level}: {formatLevel(level)}">
          <OutcomeLists
            {outcomes}
            {outcomesWithoutLevel}
            noOutcomes={describeNoOutcomes(skill, texts)}
            whyWithoutLevel={texts.profile.whyWithoutLevel}
          />
        </ReportSkill>
      {:else}
        <ReportSkill name={skill.name} summary={texts.gapAnalysis.unratedLevel} />
      {/if}
    {/each}
  </Report>
{/if}
