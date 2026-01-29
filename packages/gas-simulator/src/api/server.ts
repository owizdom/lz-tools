import express, { Request, Response, NextFunction, Express } from 'express';
import { Address, parseEther } from 'viem';
import { GasSimulator } from '../simulator/index.js';
import { bufferRecommender } from '../utils/buffer-recommender.js';
import { getSupportedChains, getChainConfig } from '../constants/chains.js';

/**
 * Create Express API server for Gas Simulator
 */
export function createServer(options: {
  rpcUrls?: Record<string, string>;
  port?: number;
}): Express {
  const app: Express = express();
  app.use(express.json());

  // Create simulator instance
  const simulator = new GasSimulator({
    rpcUrls: options.rpcUrls || {},
  });

  // Health check
  app.get('/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Get supported chains
  app.get('/api/v1/chains', (req: Request, res: Response) => {
    const chains = getSupportedChains().map((name) => {
      const config = getChainConfig(name);
      return {
        name,
        eid: config?.eid,
        nativeToken: config?.nativeToken,
        eip1559: config?.eip1559,
      };
    });
    res.json({ chains });
  });

  // Estimate gas for generic message
  app.post('/api/v1/estimate', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { srcChain, dstChain, gasLimit, nativeValue, payloadSize } = req.body;

      if (!srcChain || !dstChain) {
        res.status(400).json({ error: 'srcChain and dstChain are required' });
        return;
      }

      const estimate = await simulator.estimate({
        srcChain,
        dstChain,
        payload: payloadSize || 100,
        options: {
          gasLimit: BigInt(gasLimit || 200000),
          nativeValue: nativeValue ? BigInt(nativeValue) : undefined,
        },
      });

      res.json({
        srcChain: estimate.srcChain,
        dstChain: estimate.dstChain,
        breakdown: {
          sourceTx: estimate.breakdown.sourceTx.toString(),
          dvnFees: estimate.breakdown.dvnFees.toString(),
          executorFees: estimate.breakdown.executorFees.toString(),
          destinationGas: estimate.breakdown.destinationGas.toString(),
          total: estimate.breakdown.total.toString(),
          totalUsd: estimate.breakdown.totalUsd,
        },
        recommendedBuffer: estimate.recommendedBuffer,
        recommendedMsgValue: estimate.recommendedMsgValue.toString(),
        recommendedMsgValueFormatted: estimate.recommendedMsgValueFormatted,
        simulation: estimate.simulation ? {
          success: estimate.simulation.success,
          gasUsed: estimate.simulation.gasUsed.toString(),
          error: estimate.simulation.error,
          revertReason: estimate.simulation.revertReason,
        } : undefined,
        warnings: estimate.warnings,
        timestamp: estimate.timestamp.toISOString(),
      });
    } catch (error: any) {
      next(error);
    }
  });

  // Estimate gas for OFT transfer
  app.post('/api/v1/estimate/oft', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { srcChain, dstChain, oftAddress, amount, to, composeMsg } = req.body;

      if (!srcChain || !dstChain || !oftAddress || !amount || !to) {
        res.status(400).json({
          error: 'srcChain, dstChain, oftAddress, amount, and to are required',
        });
        return;
      }

      const estimate = await simulator.estimateOFTSend({
        srcChain,
        dstChain,
        oftAddress: oftAddress as Address,
        amount: BigInt(amount),
        to: to as Address,
        composeMsg,
      });

      res.json({
        srcChain: estimate.srcChain,
        dstChain: estimate.dstChain,
        totalCost: estimate.breakdown.total.toString(),
        totalCostFormatted: estimate.totalCostFormatted,
        recommendedBuffer: estimate.recommendedBuffer,
        recommendedMsgValue: estimate.recommendedMsgValue.toString(),
        recommendedMsgValueFormatted: estimate.recommendedMsgValueFormatted,
        simulation: estimate.simulation ? {
          success: estimate.simulation.success,
          gasUsed: estimate.simulation.gasUsed.toString(),
        } : undefined,
        warnings: estimate.warnings,
        timestamp: estimate.timestamp.toISOString(),
      });
    } catch (error: any) {
      next(error);
    }
  });

  // Compare destinations
  app.post('/api/v1/compare', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { srcChain, dstChains, gasLimit } = req.body;

      if (!srcChain || !dstChains || !Array.isArray(dstChains)) {
        res.status(400).json({
          error: 'srcChain and dstChains array are required',
        });
        return;
      }

      const comparison = await simulator.compareDestinations(
        srcChain,
        dstChains,
        { gasLimit: BigInt(gasLimit || 200000) }
      );

      res.json({
        srcChain,
        results: comparison.map(({ chain, estimate }) => ({
          dstChain: chain,
          totalCost: estimate.breakdown.total.toString(),
          totalCostFormatted: estimate.totalCostFormatted,
          recommendedMsgValue: estimate.recommendedMsgValue.toString(),
          recommendedMsgValueFormatted: estimate.recommendedMsgValueFormatted,
          recommendedBuffer: estimate.recommendedBuffer,
        })),
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      next(error);
    }
  });

  // Get buffer recommendation
  app.get('/api/v1/buffer/:srcChain/:dstChain', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { srcChain, dstChain } = req.params;

      const recommendation = await bufferRecommender.recommend(srcChain, dstChain);

      res.json({
        srcChain,
        dstChain,
        recommendedBuffer: recommendation.recommendedBuffer,
        minBuffer: recommendation.minBuffer,
        maxBuffer: recommendation.maxBuffer,
        confidence: recommendation.confidence,
        factors: recommendation.factors,
      });
    } catch (error: any) {
      next(error);
    }
  });

  // Multi-pathway estimate
  app.post('/api/v1/estimate/multi', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { srcChain, dstChains, gasLimit, nativeValue } = req.body;

      if (!srcChain || !dstChains || !Array.isArray(dstChains)) {
        res.status(400).json({
          error: 'srcChain and dstChains array are required',
        });
        return;
      }

      const result = await simulator.estimateMultiPathway({
        srcChain,
        dstChains,
        options: {
          gasLimit: BigInt(gasLimit || 200000),
          nativeValue: nativeValue ? BigInt(nativeValue) : undefined,
        },
      });

      const estimates: Record<string, any> = {};
      for (const [chain, estimate] of Object.entries(result.estimates)) {
        estimates[chain] = {
          totalCost: estimate.breakdown.total.toString(),
          totalCostFormatted: estimate.totalCostFormatted,
          recommendedMsgValue: estimate.recommendedMsgValue.toString(),
          recommendedMsgValueFormatted: estimate.recommendedMsgValueFormatted,
          recommendedBuffer: estimate.recommendedBuffer,
        };
      }

      res.json({
        srcChain: result.srcChain,
        estimates,
        totalCost: result.totalCost.toString(),
        totalCostFormatted: result.totalCostFormatted,
        timestamp: result.timestamp.toISOString(),
      });
    } catch (error: any) {
      next(error);
    }
  });

  // Error handler
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    console.error('API Error:', err);
    res.status(500).json({
      error: err.message || 'Internal server error',
      timestamp: new Date().toISOString(),
    });
  });

  return app;
}

/**
 * Start the API server
 */
export function startServer(options: {
  rpcUrls?: Record<string, string>;
  port?: number;
}): Express {
  const port = options.port || 3000;
  const app = createServer(options);

  app.listen(port, () => {
    console.log(`LayerZero Gas Simulator API running on port ${port}`);
    console.log(`Health check: http://localhost:${port}/health`);
    console.log(`API docs: http://localhost:${port}/api/v1/chains`);
  });

  return app;
}

// Start server if run directly
if (process.argv[1]?.includes('server')) {
  const rpcUrls: Record<string, string> = {};
  
  // Parse RPC URLs from environment
  for (const [key, value] of Object.entries(process.env)) {
    if (key.endsWith('_RPC_URL') && value) {
      const chain = key.replace('_RPC_URL', '').toLowerCase();
      rpcUrls[chain] = value;
    }
  }

  const port = parseInt(process.env.PORT || '3000');
  startServer({ rpcUrls, port });
}
