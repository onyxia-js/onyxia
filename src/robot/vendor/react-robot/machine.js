import { useEffect, useState } from 'react';
import { createUseMachine } from '../robot-hooks/machine.js';

export const useMachine = createUseMachine(useEffect, useState);