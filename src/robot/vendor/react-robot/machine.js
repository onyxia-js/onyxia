import { useEffect, useState } from 'react';
import { createUseMachine } from 'onyxia/robot/vendor/robot-hooks/machine.js';

export const useMachine = createUseMachine(useEffect, useState);