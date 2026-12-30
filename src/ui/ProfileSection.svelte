<script lang="ts">
  import { listProfileNeeds } from '../state/gap-needs';
  import type { Session } from '../state/session.svelte';
  import { describeProfileChart } from './describe-chart';
  import { describeSide, nameRoles } from './describe-gap';
  import { describeProfileRatings } from './describe-profile';
  import ProfileSkills from './ProfileSkills.svelte';
  import RadarPart from './RadarPart.svelte';
  import ResultSection from './ResultSection.svelte';
  import RoleSideFields from './RoleSideFields.svelte';
  import { sectionIcons } from './section-icons';
  import { getTexts } from './texts';

  let { session }: { session: Session } = $props();

  const texts = $derived(getTexts().profile);
  const map = $derived(session.document.map);
  const { profile, visibleSkills } = $derived(session.profileChoices);
  const roleNames = $derived(nameRoles(map?.roles ?? []));
  const ratings = $derived(profile && describeProfileRatings(profile, getTexts()));
</script>

<ResultSection
  {session}
  report="profile"
  icon={sectionIcons.profile}
  intro={texts.intro}
  needs={map ? listProfileNeeds(map) : []}
  needTexts={texts.needs}
>
  {#snippet choices()}
    {#if profile}
      <div class="fields">
        <RoleSideFields
          label={texts.of}
          side={{ roleId: profile.role.id, side: profile.side }}
          {roleNames}
          onrole={(roleId) => session.profileChoices.chooseRole(roleId)}
          onkind={(kind) => session.profileChoices.chooseKind(kind)}
        />
      </div>
    {/if}
  {/snippet}

  {#snippet summary()}
    {#if profile && ratings}
      <p class="main-result">
        {texts.of}
        {describeSide(roleNames.get(profile.role.id) ?? '', profile.side, getTexts().matrix)}
      </p>
      <p>
        {ratings.text}
        {#if ratings.hasUnrated}
          <a href="#mapping">{getTexts().gapAnalysis.needs.ratings.link}</a>.
        {/if}
      </p>
    {/if}
  {/snippet}

  {#if map && profile}
    <ProfileSkills {session} skills={profile.skills} />
  {/if}

  {#snippet chart()}
    {#if map && profile}
      <RadarPart
        {session}
        chart={describeProfileChart(map, profile, visibleSkills, getTexts())}
        texts={texts.chart}
      />
    {/if}
  {/snippet}
</ResultSection>

<style>
  .fields {
    max-width: var(--text-width);
  }
</style>
