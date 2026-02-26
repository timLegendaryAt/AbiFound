import type { ComponentType } from 'react';

import { FinanceMarginDesign } from './FinanceMargin';
import { FinanceRunwayDesign } from './FinanceRunway';
import { FinanceUseOfFundsDesign } from './FinanceUseOfFunds';
import { LeadershipFounderFitDesign } from './LeadershipFounderFit';
import { LeadershipFounderStyleDesign } from './LeadershipFounderStyle';
import { MarketCompetitionDesign } from './MarketCompetition';
import { MarketGrowthDesign } from './MarketGrowth';
import { MarketProblemRelevanceDesign } from './MarketProblemRelevance';
import { PeopleExpertiseDesign } from './PeopleExpertise';

import { ProductRoadmapDesign } from './ProductRoadmap';
import { ProductValidationDesign } from './ProductValidation';
import { StrategyCustomerAcquisitionDesign } from './StrategyCustomerAcquisition';
import { StrategyPartnershipsDesign } from './StrategyPartnerships';

export interface CommittedComponentProps {
  data: Record<string, unknown>;
}

/**
 * Registry mapping `domain::field_key` to a React component.
 *
 * When a component is registered here it takes absolute priority
 * over database-stored templates and AI generation.
 */
const registry: Record<string, ComponentType<CommittedComponentProps>> = {
  'finance::margin': FinanceMarginDesign,
  'finance::runway': FinanceRunwayDesign,
  'finance::use_of_funds': FinanceUseOfFundsDesign,
  'leadership::founder_fit': LeadershipFounderFitDesign,
  'leadership::founder_style': LeadershipFounderStyleDesign,
  'market::market_competition': MarketCompetitionDesign,
  'market::market_growth': MarketGrowthDesign,
  'market::problem_relevance': MarketProblemRelevanceDesign,
  'people::expertise': PeopleExpertiseDesign,
  
  'product::product_roadmap': ProductRoadmapDesign,
  'product::product_validation': ProductValidationDesign,
  'strategy::customer_acquisition': StrategyCustomerAcquisitionDesign,
  'strategy::partnerships': StrategyPartnershipsDesign,
};

/** Build a consistent lookup key */
export function registryKey(domain: string, fieldKey: string): string {
  return `${domain}::${fieldKey}`;
}

/** Look up a promoted component. Returns undefined if none registered. */
export function getCommittedComponent(
  domain: string,
  fieldKey: string,
): ComponentType<CommittedComponentProps> | undefined {
  return registry[registryKey(domain, fieldKey)];
}
